import logoDeep from '../assets/logos/MELIPONI-LOGO-HORIZONTAL-DEEP-GREEN-CENTRALIZADA@4x-8.png';
import logoWhite from '../assets/logos/MELIPONI-LOGO-HORIZONTAL-WHITE-CENTRALIZADA@4x-8.png';
import symbolWhite from '../assets/symbols/MELIPONI-SIMBOLO-ISOLADO-WHITE@4x-8.png';

export default function AuthShell({ children }) {
  return (
    <main className="grid min-h-screen min-h-dvh bg-surface-soft lg:grid-cols-[minmax(0,1.05fr)_minmax(28rem,0.95fr)]">
      <section
        className="relative hidden overflow-hidden bg-brand-deep lg:flex"
        aria-label="Meliponi Brasil"
      >
        <img
          src={symbolWhite}
          alt=""
          className="pointer-events-none absolute -bottom-32 -right-32 w-[36rem] max-w-none opacity-[0.08]"
          aria-hidden="true"
        />

        <div className="relative z-10 flex w-full flex-col justify-between p-12 xl:p-16">
          <div className="flex h-24 items-center overflow-hidden">
            <img
              src={logoWhite}
              alt="Meliponi Brasil"
              className="-ml-8 w-72 max-w-none"
            />
          </div>

          <div className="max-w-xl pb-8">
            <p className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-brand-light">
              Gestão conectada
            </p>
            <h1 className="mt-4 max-w-lg font-display text-4xl font-semibold leading-tight text-white xl:text-5xl">
              Inteligência para cuidar de cada colmeia.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-brand-mist/80 xl:text-lg">
              Rastreabilidade, métricas ESG e impacto ambiental reunidos em uma experiência clara e confiável.
            </p>
          </div>
        </div>
      </section>

      <section className="flex min-w-0 items-center justify-center px-4 py-6 sm:px-8 sm:py-10 lg:px-12">
        <div className="w-full max-w-md">
          <div className="mb-5 flex h-16 items-center justify-center overflow-hidden lg:hidden">
            <img
              src={logoDeep}
              alt="Meliponi Brasil"
              className="w-56 max-w-none"
            />
          </div>

          <div className="rounded-2xl border border-border/30 bg-surface p-5 shadow-sm sm:p-8">
            {children}
          </div>
        </div>
      </section>
    </main>
  );
}
