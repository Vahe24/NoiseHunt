
import { ShieldCheck, ArrowRight } from 'lucide-react'

interface LandingPageProps {
  onLaunch: () => void
}

export default function LandingPage({ onLaunch }: LandingPageProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background">
      <div className="text-center">
        <ShieldCheck
          size={48}
          className="mx-auto mb-6 text-primary"
        />

        <h1 className="text-5xl font-bold tracking-tight">
          NoiseHunt
        </h1>

        <p className="mt-3 text-lg text-text-secondary">
          Cut the noise. Keep the signal.
        </p>

        <p className="mt-2 text-sm text-text-secondary">
          Open-source SIEM alert optimization
        </p>

        <button
          onClick={onLaunch}
          className="mx-auto mt-8 flex items-center gap-2 rounded-md bg-primary px-6 py-3 font-medium text-white hover:bg-primary-hover"
        >
          Launch Application
          <ArrowRight size={18} />
        </button>

        <p className="mt-8 font-mono text-xs text-text-secondary">
          Developed by Vahe24
        </p>
      </div>
    </main>
  )
}
