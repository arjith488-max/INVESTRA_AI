import datetime
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from ..database import get_db
from ..models.user import User
from ..schemas.schemas import UserLogin, UserRegister, UserResponse, TokenResponse
from ..security.auth import hash_password, verify_password, create_access_token, get_current_user, require_roles
from ..security.governance import rate_limit_auth
from ..audit.ledger import log_audit_event

router = APIRouter(prefix="/auth", tags=["Authentication"])

@router.post("/register", response_model=TokenResponse, dependencies=[Depends(rate_limit_auth)])
def register_user(data: UserRegister, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == data.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this email address already exists."
        )

    # Security: Public self-registration always assigns the standard investigator role.
    # Only authorized administrators may elevate roles via the admin role endpoint.
    role = "investigator"

    new_user = User(
        email=data.email,
        full_name=data.full_name,
        hashed_password=hash_password(data.password),
        role=role,
        is_active=True
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    log_audit_event(
        db,
        actor_email=new_user.email,
        action="USER_REGISTERED",
        resource_type="user",
        resource_id=new_user.id,
        metadata_json={"role": new_user.role, "email": new_user.email}
    )

    access_token = create_access_token({"sub": new_user.email, "role": new_user.role})
    return TokenResponse(access_token=access_token, user=new_user)

@router.post("/login", response_model=TokenResponse, dependencies=[Depends(rate_limit_auth)])
def login_user(data: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email).first()
    if not user or not verify_password(data.password, user.hashed_password):
        log_audit_event(
            db,
            actor_email=data.email,
            action="LOGIN_FAILED",
            resource_type="user",
            outcome="failure",
            metadata_json={"attempted_email": data.email}
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email credentials or password."
        )

    if not user.is_active:
        raise HTTPException(status_code=403, detail="User account is deactivated.")

    log_audit_event(
        db,
        actor_email=user.email,
        action="LOGIN_SUCCESS",
        resource_type="user",
        resource_id=user.id,
        metadata_json={"role": user.role}
    )

    access_token = create_access_token({"sub": user.email, "role": user.role})
    return TokenResponse(access_token=access_token, user=user)

@router.get("/me", response_model=UserResponse)
def get_current_user_profile(current_user: User = Depends(get_current_user)):
    return current_user

@router.get("/users", response_model=list[UserResponse])
def list_system_users(db: Session = Depends(get_db), current_user: User = Depends(require_roles(["admin", "investigator"]))):
    return db.query(User).all()

@router.patch("/users/{user_id}/role", response_model=UserResponse)
def update_user_role(
    user_id: str,
    role: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin"]))
):
    if role not in ["admin", "investigator", "reviewer", "viewer"]:
        raise HTTPException(status_code=400, detail="Invalid role specified.")
    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")
    old_role = target.role
    target.role = role
    db.commit()
    db.refresh(target)
    log_audit_event(
        db,
        actor_email=current_user.email,
        action="USER_ROLE_UPDATED",
        resource_type="user",
        resource_id=target.id,
        metadata_json={"target_email": target.email, "old_role": old_role, "new_role": role}
    )
    return target
