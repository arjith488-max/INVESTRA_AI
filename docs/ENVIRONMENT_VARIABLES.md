# INVESTRA AI — Environment Variables Reference

| Variable Name | Required | Default Value | Description |
|---|---|---|---|
| `PORT` | No | `8000` | Port for the FastAPI server |
| `ENVIRONMENT` | No | `development` | Environment mode (`development` / `production`) |
| `SECRET_KEY` | Yes | (Preconfigured in dev) | JWT signing secret key |
| `ALGORITHM` | No | `HS256` | JWT cryptographic algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | `480` | Session duration in minutes (8 hours) |
| `DATABASE_URL` | No | `sqlite:///./investra.db` | Database connection string (SQLite or PostgreSQL) |
| `STORAGE_DIR` | No | `./uploads` | Local directory for evidence storage |
| `MAX_UPLOAD_SIZE_MB` | No | `50` | Maximum file size for evidence uploads |
| `GEMINI_API_KEY` | No | `""` | Google Gemini API Key (activates live LLM parsing) |
| `AI_MODEL_NAME` | No | `gemini-1.5-pro` | Default AI model identifier |
| `CORS_ORIGINS` | No | `*` | Allowed CORS origins for external API access |
