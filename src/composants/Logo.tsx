/** Deux étagères : un bocal, un fruit, et de la place pour la suite. */
export function Signe({ taille = 28 }: { taille?: number }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="16" fill="#12352c" />
      <rect x="13" y="13" width="13" height="16" rx="3.5" fill="#ffd24a" />
      <circle cx="40" cy="21.5" r="7.5" fill="#ff7a59" />
      <rect x="10" y="30" width="44" height="3.5" rx="1.75" fill="#cfe6df" />
      <rect x="28" y="39" width="20" height="11" rx="3.5" fill="#6cc48a" />
      <rect x="10" y="51" width="44" height="3.5" rx="1.75" fill="#cfe6df" />
    </svg>
  );
}

export const Logo = () => (
  <span className="logo"><Signe /><span>Larder</span></span>
);
