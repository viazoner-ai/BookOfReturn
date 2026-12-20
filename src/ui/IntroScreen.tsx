import React, { useState } from 'react';
import { BookOpen, ChevronRight, SkipForward, Sparkles } from 'lucide-react';

const CHAPTERS = [
  {
    eyebrow: 'Пролог · Глава первая',
    title: 'Книга, которой не должно было быть',
    text: 'С детства тебя завораживал мир магии. Ты читал легенды, изучал старые символы и представлял, что однажды найдёшь настоящее заклинание.',
  },
  {
    eyebrow: 'Пролог · Глава вторая',
    title: 'Слова на забытом языке',
    text: 'Однажды в старой библиотеке ты заметил книгу без названия. Её переплёт был холодным, а на странице — заклинание, написанное чернилами, похожими на тени.',
  },
  {
    eyebrow: 'Пролог · Глава третья',
    title: 'Мир за страницей',
    text: 'Ты прочитал слова вслух. Комната вспыхнула рунами, страницы закружились вихрем — и пол исчез под ногами. Когда ты открыл глаза, над незнакомым миром уже поднималась чужая луна.',
  },
];

interface IntroScreenProps {
  onFinish: () => void;
}

export const IntroScreen: React.FC<IntroScreenProps> = ({ onFinish }) => {
  const [chapter, setChapter] = useState(0);
  const current = CHAPTERS[chapter];
  const finish = () => {
    try { localStorage.setItem('book_of_return_intro_seen_v1', '1'); } catch { /* storage may be disabled */ }
    onFinish();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#08060b]/95 p-5 text-[#f4ead8] backdrop-blur-md">
      <div className="pointer-events-none absolute inset-0 opacity-70" style={{ background: 'radial-gradient(ellipse at 50% 45%, rgba(95,45,130,.34), transparent 58%), radial-gradient(ellipse at 20% 85%, rgba(180,105,45,.12), transparent 45%)' }} />
      <div className="pointer-events-none absolute inset-0 opacity-20" style={{ backgroundImage: 'linear-gradient(transparent 96%, rgba(240,200,120,.18) 100%), linear-gradient(90deg, transparent 96%, rgba(240,200,120,.12) 100%)', backgroundSize: '48px 48px' }} />
      <section key={chapter} className="relative w-full max-w-2xl animate-[fade-in_.7s_ease-out] rounded-xl border border-[#c79a52]/45 bg-[#17100f]/90 p-7 shadow-[0_0_90px_rgba(115,54,145,.22)] sm:p-11">
        <div className="mb-8 flex items-center justify-between border-b border-[#c79a52]/25 pb-4">
          <div className="flex items-center gap-3 text-[#e7c27a]"><BookOpen className="h-6 w-6" /><span className="text-xs uppercase tracking-[.24em]">Книга Возвращения</span></div>
          <div className="flex gap-1.5" aria-label={`Глава ${chapter + 1} из ${CHAPTERS.length}`}>
            {CHAPTERS.map((_, i) => <span key={i} className={`h-1.5 w-7 rounded-full ${i <= chapter ? 'bg-[#e6bb68]' : 'bg-stone-700'}`} />)}
          </div>
        </div>
        <div className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.24em] text-purple-200/75"><Sparkles className="h-3.5 w-3.5" />{current.eyebrow}</div>
        <h1 className="font-display text-3xl font-bold leading-tight text-[#fff3d8] sm:text-4xl">{current.title}</h1>
        <p className="font-lore mt-6 min-h-32 text-lg leading-8 text-[#e6d8c2] sm:text-xl">{current.text}</p>
        <div className="mt-9 flex flex-col-reverse items-center justify-between gap-4 border-t border-[#c79a52]/20 pt-5 sm:flex-row">
          <button onClick={finish} className="flex items-center gap-2 text-xs text-stone-400 transition hover:text-stone-200"><SkipForward className="h-4 w-4" />Пропустить вступление</button>
          <button onClick={chapter + 1 < CHAPTERS.length ? () => setChapter(chapter + 1) : finish} className="bronze-btn bronze-btn-primary flex items-center gap-2 rounded-md px-6 py-3 font-display font-bold uppercase tracking-wide">
            {chapter + 1 < CHAPTERS.length ? 'Далее' : 'Войти в этот мир'}<ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    </div>
  );
};
