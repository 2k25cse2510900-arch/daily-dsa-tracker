import React from 'react';
import { X, Clock, ArrowRight } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';

export default function PlaceholderModal() {
  const { placeholderModal, closePlaceholderModal } = useStudio();
  const { isOpen, title, description, targetPhase } = placeholderModal;

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      onClick={closePlaceholderModal}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-[#F4EFE7]/40 backdrop-blur-sm" />

      {/* Dialog */}
      <div
        className="modal-enter relative z-10 w-full max-w-md bg-[#161412] border border-[#332B24] rounded-2xl shadow-2xl p-6"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        {/* Close */}
        <button
          onClick={closePlaceholderModal}
          className="absolute top-4 right-4 w-7 h-7 rounded-lg hover:bg-[#1E1A16] flex items-center justify-center transition-colors"
          aria-label="Close"
        >
          <X className="w-4 h-4 text-[#B8AC9C]" />
        </button>

        {/* Icon */}
        <div className="w-12 h-12 rounded-xl bg-[#1E1A16] border border-[#332B24] flex items-center justify-center mb-4">
          <Clock className="w-6 h-6 text-[#FF6A2A]" />
        </div>

        {/* Content */}
        <h2 id="modal-title" className="text-lg font-black text-[#F4EFE7] mb-1">
          {title}
        </h2>
        <p className="text-xs font-semibold text-[#FF6A2A] mb-3 uppercase tracking-wider">
          {targetPhase}
        </p>
        <p className="text-sm text-[#B8AC9C] leading-relaxed mb-6">{description}</p>

        {/* Tags */}
        <div className="flex flex-wrap gap-2 mb-6">
          {['In Development', 'CharacterVerse Phase Plan', 'Coming Soon'].map((tag) => (
            <span
              key={tag}
              className="text-[11px] font-medium bg-[#1E1A16] text-[#FF6A2A] border border-[#332B24] px-2 py-1 rounded-lg"
            >
              {tag}
            </span>
          ))}
        </div>

        {/* CTA */}
        <button
          onClick={closePlaceholderModal}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#FF6A2A] to-[#E05519] text-white text-sm font-bold hover:brightness-105 transition-all duration-200 flex items-center justify-center gap-2 shadow-md shadow-black/40"
        >
          Back to Studio
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
