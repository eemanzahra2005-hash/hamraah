// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { CtaSection } from './sections/CtaSection'
import { FeaturesSection } from './sections/FeaturesSection'
import { Hero } from './sections/Hero'
import { HowItWorks } from './sections/HowItWorks'
import { ServicesSection } from './sections/ServicesSection'

// Landing page = 5 sections, each its own component (and CSS Module),
// so every file stays short and easy to explain.
export default function Landing() {
  // No page name: the tab shows the full "Hamraah – AI Road Companion"
  useDocumentTitle(null)

  return (
    <>
      <Hero />
      <ServicesSection />
      <HowItWorks />
      <FeaturesSection />
      <CtaSection />
    </>
  )
}
