import React from 'react';
import {
  Activity,
  Bookmark,
  ChevronRight,
  MessageSquareText,
  ScanLine,
  Search,
  Sparkles,
} from 'lucide-react';
import { Language } from '../types';
import { t } from '../i18n/translations';

export type QuickActionType =
  | 'exercise'
  | 'saved'
  | 'search'
  | 'chat'
  | 'text'
  | 'photo';

interface FloatingActionMenuProps {
  open: boolean;
  language: Language;
  onClose: () => void;
  onSelect: (action: QuickActionType) => void;
}

export const FloatingActionMenu: React.FC<FloatingActionMenuProps> = ({
  open,
  language,
  onClose,
  onSelect,
}) => {
  if (!open) return null;
  const tr = t(language);

  const items: {
    id: QuickActionType;
    title: string;
    sub: string;
    aiBadge?: boolean;
    iconBg: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'exercise',
      title: tr.addExercise,
      sub: tr.addExerciseSub,
      iconBg: 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900',
      icon: <Activity className="w-5 h-5" />,
    },
    {
      id: 'saved',
      title: tr.savedFoods,
      sub: tr.savedFoodsSub,
      iconBg: 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-500',
      icon: <Bookmark className="w-5 h-5 fill-emerald-500" />,
    },
    {
      id: 'search',
      title: tr.searchFood,
      sub: tr.searchFoodSub,
      iconBg: 'bg-amber-50 dark:bg-amber-500/20 text-amber-500',
      icon: <Search className="w-5 h-5" />,
    },
    {
      id: 'chat',
      title: tr.aiChat,
      sub: tr.aiChatSub,
      aiBadge: true,
      iconBg: 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900',
      icon: <Sparkles className="w-5 h-5" />,
    },
    {
      id: 'text',
      title: tr.textAnalysis,
      sub: tr.textAnalysisSub,
      aiBadge: true,
      iconBg: 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900',
      icon: <MessageSquareText className="w-5 h-5" />,
    },
    {
      id: 'photo',
      title: tr.photoAnalysis,
      sub: tr.photoAnalysisSub,
      aiBadge: true,
      iconBg: 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900',
      icon: <ScanLine className="w-5 h-5" />,
    },
  ];

  return (
    <div
      className="absolute inset-0 z-40 bg-black/25 dark:bg-black/55 backdrop-blur-[2px] flex flex-col justify-end items-end px-4 pb-24 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[330px] space-y-2.5 animate-float-up"
        onClick={(e) => e.stopPropagation()}
      >
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            className="w-full rounded-2xl bg-white dark:bg-[#1A1E26] border border-neutral-200/70 dark:border-neutral-800 px-4 py-3.5 shadow-xl flex items-center gap-3.5 text-left hover:scale-[1.01] active:scale-[0.99] transition"
          >
            <div
              className={`w-11 h-11 rounded-full shrink-0 flex items-center justify-center ${item.iconBg}`}
            >
              {item.icon}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold text-[15px] text-neutral-900 dark:text-white truncate">
                  {item.title}
                </span>
                {item.aiBadge && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md font-bold bg-emerald-50 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300">
                    Gemini
                  </span>
                )}
              </div>
              <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                {item.sub}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
          </button>
        ))}
      </div>
    </div>
  );
};
