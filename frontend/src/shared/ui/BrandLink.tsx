import Link from "next/link";

export function BrandLink({ className }: { className: string }) {
  return (
    <Link className={className} href="/" aria-label="Saboqchi bosh sahifasi">
      <span className="brand-emblem">
        <img className="brand-logo" src="/dizayn/saboqchi-logo.webp" width="288" height="288" alt="" />
      </span>
      <span>Saboqchi</span>
    </Link>
  );
}
