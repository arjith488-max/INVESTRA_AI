import React from 'react';
import { LucideIcon, Inbox } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  icon?: LucideIcon;
  actionText?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  icon: Icon = Inbox,
  actionText,
  onAction,
}) => {
  return (
    <div className="text-center py-12 px-4 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC]/60">
      <div className="w-12 h-12 rounded-xl bg-white border border-[#E4E7EC] flex items-center justify-center mx-auto mb-4 text-[#667085] shadow-sm">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="text-base font-bold text-[#172033]">
        {title}
      </h3>
      <p className="text-xs text-[#667085] max-w-sm mx-auto mt-1 mb-5 font-medium leading-relaxed">
        {description}
      </p>
      {actionText && onAction && (
        <button
          onClick={onAction}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 shadow-sm transition-all"
        >
          {actionText}
        </button>
      )}
    </div>
  );
};
