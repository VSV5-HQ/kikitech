import React, { useState } from 'react';

export type KikiPose =
  | 'hero'
  | 'waving'
  | 'reading'
  | 'explaining'
  | 'thinking'
  | 'celebrating';

const KIKI_POSE_ASSETS: Record<KikiPose, { src: string; alt: string }> = {
  hero: {
    src: '/src/assets/images/kiki_hero_book_1796804268446.jpg',
    alt: 'KiKi the Scholar Bunny standing with her lavender hardcover book and round scholar glasses',
  },
  waving: {
    src: '/src/assets/images/kiki_waving_hello_1796804268659.jpg',
    alt: 'KiKi the Scholar Bunny waving hello warmly with a tablet',
  },
  reading: {
    src: '/src/assets/images/kiki_reading_doc_1796804270631.jpg',
    alt: 'KiKi the Scholar Bunny attentively reading floating lavender documents',
  },
  explaining: {
    src: '/src/assets/images/kiki_explaining_ai_1796804270291.jpg',
    alt: 'KiKi the Scholar Bunny explaining a document step clearly',
  },
  thinking: {
    src: '/src/assets/images/kiki_thinking_chin_1796804270888.jpg',
    alt: 'KiKi the Scholar Bunny thinking thoughtfully with a finger on her chin',
  },
  celebrating: {
    src: '/src/assets/images/kiki_celebrating_laptop_1796804270471.jpg',
    alt: 'KiKi the Scholar Bunny celebrating beside a lavender laptop',
  },
};

interface KikiMascotProps {
  pose?: KikiPose;
  className?: string;
  imgClassName?: string;
}

export const KikiMascot: React.FC<KikiMascotProps> = ({
  pose = 'hero',
  className = '',
  imgClassName = 'w-full h-full object-cover',
}) => {
  const [failed, setFailed] = useState(false);
  const asset = KIKI_POSE_ASSETS[pose];

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#34205F] text-[#DCC9FF] p-4 text-center ${className}`}
        role="img"
        aria-label={asset.alt}
      >
        <span className="text-3xl mb-1" aria-hidden="true">🐰</span>
        <span className="text-xs font-medium">KiKi</span>
      </div>
    );
  }

  return (
    <div className={`overflow-hidden bg-[#34205F] ${className}`}>
      <img
        src={asset.src}
        alt={asset.alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={imgClassName}
      />
    </div>
  );
};
