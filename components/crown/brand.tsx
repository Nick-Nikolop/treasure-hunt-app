import Image from "next/image"

/** The Hunt × Καλαματιανό Καρναβάλι, shown in the top bar of this hunt instead of the plain site logo. */
export function CrownBrand() {
  return (
    <span className="flex items-center gap-2.5 sm:gap-4">
      <Image src="/carnival/logo.webp" alt="" width={96} height={96} priority className="size-11 object-contain sm:size-12" />
      <span aria-hidden="true" className="font-serif text-lg leading-none text-[var(--l6-gold)]/70 sm:text-xl">
        ×
      </span>
      <Image src="/carnival/kalamata-carnival.webp" alt="" width={96} height={88} priority className="h-10 w-auto object-contain sm:h-11" />
    </span>
  )
}
