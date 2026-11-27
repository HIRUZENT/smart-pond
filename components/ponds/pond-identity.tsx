type PondIdentityProps = {
  name: string;
  fishSpecies?: string | null;
  code: string;
  compact?: boolean;
  className?: string;
};

export function PondIdentity({
  name,
  fishSpecies,
  code,
  compact = false,
  className = "",
}: PondIdentityProps) {
  return (
    <div className={className}>
      <p
        className={`font-semibold text-gray-900 ${
          compact ? "text-xs" : "text-sm"
        }`}
      >
        {name}
      </p>

      <p
        className={`mt-1 text-gray-600 ${
          compact ? "text-[11px]" : "text-xs"
        }`}
      >
        ({fishSpecies?.trim() || "Komoditas belum diisi"})
      </p>

      <p
        className={`mt-1 font-mono text-gray-500 ${
          compact ? "text-[10px]" : "text-[11px]"
        }`}
      >
        {code}
      </p>
    </div>
  );
}
