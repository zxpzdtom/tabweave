import { lazy, Suspense } from 'react'
import {
  Books,
  Briefcase,
  Browser,
  CalendarDots,
  ChatCircleDots,
  Cloud,
  Code,
  EnvelopeSimple,
  FigmaLogo,
  Folder,
  GameController,
  GithubLogo,
  GitlabLogo,
  GoogleChromeLogo,
  GoogleDriveLogo,
  Heart,
  Images,
  MagnifyingGlass,
  Monitor,
  MusicNotes,
  Newspaper,
  Notepad,
  NotionLogo,
  OpenAiLogo,
  PenNib,
  PlayCircle,
  ShoppingCart,
  SlackLogo,
  Sparkle,
  SpotifyLogo,
  Star,
  Tag,
  TelegramLogo,
  Wallet,
  WechatLogo,
  YoutubeLogo,
  type Icon,
} from '@phosphor-icons/react'
import type { RuleIconKey } from '../lib/rule-icon-catalog'

// Default rules and the original palette render synchronously. Only load the
// extended set when a rule uses it or the icon gallery opens.
const icons = {
  browser: Browser,
  folder: Folder,
  work: Briefcase,
  star: Star,
  heart: Heart,
  tag: Tag,
  docs: Books,
  notes: Notepad,
  mail: EnvelopeSimple,
  calendar: CalendarDots,
  chat: ChatCircleDots,
  cloud: Cloud,
  code: Code,
  local: Monitor,
  ai: Sparkle,
  design: PenNib,
  images: Images,
  search: MagnifyingGlass,
  shopping: ShoppingCart,
  video: PlayCircle,
  music: MusicNotes,
  games: GameController,
  finance: Wallet,
  news: Newspaper,
  github: GithubLogo,
  gitlab: GitlabLogo,
  figma: FigmaLogo,
  notion: NotionLogo,
  chrome: GoogleChromeLogo,
  openai: OpenAiLogo,
  wechat: WechatLogo,
  telegram: TelegramLogo,
  slack: SlackLogo,
  youtube: YoutubeLogo,
  spotify: SpotifyLogo,
  drive: GoogleDriveLogo,
} satisfies Partial<Record<RuleIconKey, Icon>>

export type ExtraKey = Exclude<RuleIconKey, keyof typeof icons>
const ExtraRuleGlyph = lazy(() => import('./ExtraRuleGlyph'))

function isStandard(key: RuleIconKey): key is keyof typeof icons {
  return Object.hasOwn(icons, key)
}

export function RuleGlyph({
  name,
  size,
  weight,
}: {
  name: RuleIconKey
  size: number
  weight: 'fill' | 'bold' | 'duotone'
}) {
  if (isStandard(name)) {
    const Glyph = icons[name]
    return <Glyph size={size} weight={weight} aria-hidden />
  }
  return (
    <Suspense fallback={<svg width={size} height={size} aria-hidden />}>
      <ExtraRuleGlyph name={name} size={size} weight={weight} />
    </Suspense>
  )
}
