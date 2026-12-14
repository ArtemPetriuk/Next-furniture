import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { OpenAssistantButton } from "./open-assistant-button";

interface PhotoBannerProps {
  eyebrow: string;
  title: string;
  text: string;
  href: string;
  cta: string;
  image: string;
  imageAlt: string;
  /** Фото зліва, а текст справа (щоб банери на сторінці чергувалися) */
  reverse?: boolean;
  className?: string;
}

/** Половина банера з фото: під текстом на телефоні, поруч із ним від md */
const BannerPhoto: React.FC<{ src: string; alt: string }> = ({ src, alt }) => (
  <div className="relative min-h-[220px] sm:min-h-[260px] md:min-h-[300px]">
    <Image
      src={src}
      alt={alt}
      fill
      sizes="(min-width: 1280px) 460px, (min-width: 768px) 45vw, 100vw"
      className="object-cover"
    />
  </div>
);

/** Широкий банер між секціями каталогу: фото кімнати + запрошення в категорію */
export const PhotoBanner: React.FC<PhotoBannerProps> = ({
  eyebrow,
  title,
  text,
  href,
  cta,
  image,
  imageAlt,
  reverse = false,
  className,
}) => (
  <section
    className={cn(
      "grid overflow-hidden rounded-3xl bg-[#f3efe9] md:grid-cols-2",
      className,
    )}
  >
    <div
      className={cn(
        "flex flex-col justify-center p-6 sm:p-8 xl:p-10",
        reverse && "md:order-2",
      )}
    >
      <p className="text-sm font-bold uppercase tracking-wider text-primary">
        {eyebrow}
      </p>
      <p className="mt-2 text-2xl font-black leading-tight text-gray-900 [text-wrap:balance] xl:text-3xl">
        {title}
      </p>
      <p className="mt-3 leading-relaxed text-gray-600">{text}</p>
      <Link
        href={href}
        className="group mt-6 inline-flex h-12 w-fit items-center gap-2 rounded-2xl bg-primary px-6 font-bold text-white transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        {cta}
        <ArrowRight
          size={18}
          className="transition-transform group-hover:translate-x-1"
        />
      </Link>
    </div>

    <BannerPhoto src={image} alt={imageAlt} />
  </section>
);

/** Банер AI-доради: те саме вікно чату, що й кнопка в hero */
export const AssistantBanner: React.FC<{ className?: string }> = ({
  className,
}) => (
  <section
    className={cn(
      "grid overflow-hidden rounded-3xl bg-gradient-to-br from-violet-700 to-primary text-white md:grid-cols-2",
      className,
    )}
  >
    <div className="relative flex flex-col justify-center overflow-hidden p-6 sm:p-8 xl:p-10">
      {/* Декоративне коло на фоні */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-16 h-64 w-64 rounded-full bg-white/5"
      />

      <div className="relative">
        <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-violet-200">
          <Sparkles size={16} aria-hidden="true" />
          Doradca AI
        </p>
        <p className="mt-2 text-2xl font-black leading-tight [text-wrap:balance] xl:text-3xl">
          Nie wiesz, co wybrać? Zapytaj doradcę
        </p>
        <p className="mt-3 leading-relaxed text-violet-100">
          Opisz, czego szukasz, a doradca znajdzie meble w Twoim budżecie,
          porówna warianty i doda wybrany do koszyka. Na przykład:{" "}
          <q className="font-semibold text-white">
            Szukam sofy do salonu do 3000&nbsp;zł
          </q>
          .
        </p>
        <OpenAssistantButton className="mt-6 w-fit border-white/0 bg-white text-primary hover:bg-violet-50 focus-visible:ring-white focus-visible:ring-offset-primary" />
      </div>
    </div>

    <BannerPhoto
      src="/images/banner-doradca.webp"
      alt="Fioletowy fotel w jasnym salonie i stolik z próbkami tkanin"
    />
  </section>
);
