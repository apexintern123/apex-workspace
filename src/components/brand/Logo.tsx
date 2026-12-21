import Image from "next/image";

/** The company logo on its own navy panel (the artwork has a dark background). */
export function Logo({ className = "", priority = false }: { className?: string; priority?: boolean }) {
  return (
    <div className={`overflow-hidden rounded-xl bg-navy-950 ${className}`}>
      <Image
        src="/brand/apex-logo.png"
        alt="Apex Smart Home Private Limited"
        width={960}
        height={480}
        priority={priority}
        className="h-auto w-full"
      />
    </div>
  );
}
