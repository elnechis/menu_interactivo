interface JuanchoEmblemProps {
  className?: string;
}

export function JuanchoEmblem({ className = 'w-12 h-12' }: JuanchoEmblemProps) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Cabello */}
      <path
        d="M26 51C26 30.5 40.5 18 60 18C79.5 18 94 30.5 94 51V55H84V44C84 36 74 32 60 32C46 32 36 36 36 44V55H26V51Z"
        fill="currentColor"
      />
      {/* Orejas */}
      <path
        d="M25 56C19.5 56 16 60.5 16 66C16 71.5 19.5 76 25 76"
        stroke="currentColor"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M95 56C100.5 56 104 60.5 104 66C104 71.5 100.5 76 95 76"
        stroke="currentColor"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      {/* Rostro */}
      <path
        d="M27 52C27 77 38 97 60 97C82 97 93 77 93 52"
        stroke="currentColor"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      {/* Cejas */}
      <path d="M39 50L49 48" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M81 50L71 48" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
      {/* Ojos */}
      <ellipse cx="45" cy="62" rx="4" ry="5" fill="currentColor" />
      <ellipse cx="75" cy="62" rx="4" ry="5" fill="currentColor" />
      {/* Bigote característico */}
      <path
        d="M60 72C55 68 46 69 40 73C35 76 33 73 35 70C38 78 48 80 60 75C72 80 82 78 85 70C87 73 85 76 80 73C74 69 65 68 60 72Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Sonrisa */}
      <path
        d="M53 84C57 87 63 87 67 84"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}
