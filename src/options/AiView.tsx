import { useState } from 'react'
import {
  Article,
  Flask,
  Stack,
  CheckCircle,
  OpenAiLogo,
  GoogleChromeLogo,
  PlugsConnected,
  Sparkle,
  TreeStructure,
  type Icon,
  Cpu,
  Robot,
  SquaresFour,
} from '@phosphor-icons/react'
import {
  DEFAULT_AI_GROUPING_MODELS,
  DEFAULT_OPENAI_GROUPING_MODEL,
  DEFAULT_GEMINI_AI_GROUPING_MODEL,
  OPENROUTER_AI_GROUPING_MODEL_PLACEHOLDER,
} from '../lib/constants'
import { type AiGroupingProvider, type AiGroupingSettings } from '../lib/types'
import {
  IosButton,
  IosStepper,
  IosFieldLabel,
  IosGlyphWell,
  IosGroupedSection,
  IosInput,
  IosListRow,
  IosSwitch,
} from '../components/options-ui'
import { type Settings } from './useSettings'
import { choiceKeys } from './choiceKeys'
import { AiPromptEditor } from './AiPromptEditor'
import { AiConnectionTest } from './AiConnectionTest'
import { ArticleExtractionPreview, AiPreview } from './AiGroupingActions'
import { AiKeyFields } from './AiKeyFields'

export function AiView({ settings, onApplied }: { settings: Settings; onApplied: () => void }) {
  const { t, ai: aiGroupingSettings, change } = settings
  const [articlePreviewOpen, setArticlePreviewOpen] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const aiProviders: Array<{
    value: AiGroupingProvider
    label: string
    hint: string
    icon: Icon
  }> = [
    { value: 'openai', icon: OpenAiLogo, label: 'OpenAI', hint: 'api.openai.com' },
    { value: 'openrouter', icon: TreeStructure, label: 'OpenRouter', hint: 'openrouter.ai' },
    { value: 'gemini', icon: Sparkle, label: 'Gemini', hint: 'Google AI' },
    { value: 'compatible', icon: PlugsConnected, label: t.compatible, hint: 'OpenAI API' },
    { value: 'chromeBuiltIn', icon: GoogleChromeLogo, label: t.builtIn, hint: 'Gemini Nano' },
  ]

  function updateAiGroupingSettings(patch: Partial<AiGroupingSettings>) {
    const current = aiGroupingSettings
    const provider = patch.provider ?? current.provider
    const model = patch.model ?? current.models[provider] ?? DEFAULT_AI_GROUPING_MODELS[provider]
    const apiKey = patch.apiKey ?? current.apiKeys[provider] ?? ''
    change({
      ai: {
        ...current,
        ...patch,
        provider,
        model,
        apiKey,
        models: patch.model === undefined ? current.models : { ...current.models, [provider]: model },
        apiKeys: patch.apiKey === undefined ? current.apiKeys : { ...current.apiKeys, [provider]: apiKey },
      },
    })
  }

  return (
    <div className="space-y-[var(--ios-section-gap)]">
      <IosGroupedSection
        header={t.aiActivation}
        footer={t.aiActivationHelp}
        headerAction={aiGroupingSettings.enabled && <AiPreview settings={settings} onApplied={onApplied} />}
      >
        <IosListRow
          icon={
            <IosGlyphWell tinted={aiGroupingSettings.enabled}>
              <Robot size={15} weight={aiGroupingSettings.enabled ? 'fill' : 'regular'} />
            </IosGlyphWell>
          }
          title={t.aiGroupingEnabled}
          description={t.aiGroupingEnabledDesc}
          control={
            <IosSwitch
              checked={aiGroupingSettings.enabled}
              ariaLabel={t.aiGroupingEnabled}
              onChange={(enabled) => void updateAiGroupingSettings({ enabled })}
            />
          }
        />
        <IosListRow
          icon={
            <IosGlyphWell tinted={aiGroupingSettings.includeGroupedTabs}>
              <SquaresFour size={15} weight={aiGroupingSettings.includeGroupedTabs ? 'fill' : 'regular'} />
            </IosGlyphWell>
          }
          title={t.aiIncludeGrouped}
          description={t.aiIncludeGroupedDesc}
          control={
            <IosSwitch
              checked={aiGroupingSettings.includeGroupedTabs}
              ariaLabel={t.aiIncludeGrouped}
              onChange={(includeGroupedTabs) => void updateAiGroupingSettings({ includeGroupedTabs })}
            />
          }
        />
        <IosListRow
          icon={
            <IosGlyphWell tinted>
              <Stack size={15} weight="fill" />
            </IosGlyphWell>
          }
          title={t.aiMinimum}
          description={t.aiMinimumHelp}
          control={
            <IosStepper
              value={aiGroupingSettings.groupMinTabs}
              min={2}
              max={30}
              unit={t.tabUnit}
              ariaLabel={t.aiMinimum}
              decrease={t.decrease}
              increase={t.increase}
              onCommit={(groupMinTabs) => updateAiGroupingSettings({ groupMinTabs })}
            />
          }
        />
        <IosListRow
          icon={
            <IosGlyphWell tinted={aiGroupingSettings.readPageContext}>
              <Article size={15} weight={aiGroupingSettings.readPageContext ? 'fill' : 'regular'} />
            </IosGlyphWell>
          }
          title={t.aiArticles}
          description={t.aiArticlesHelp}
          control={
            <IosSwitch
              checked={aiGroupingSettings.readPageContext}
              ariaLabel={t.aiArticles}
              onChange={(readPageContext) => updateAiGroupingSettings({ readPageContext })}
            />
          }
        />
        <IosListRow
          isLast
          icon={<IosGlyphWell><Flask size={15} weight="duotone" /></IosGlyphWell>}
          title={t.articlePreview}
          description={t.articlePreviewHelp}
          chevron
          onClick={() => setArticlePreviewOpen(true)}
        />
      </IosGroupedSection>
      {articlePreviewOpen && (
        <ArticleExtractionPreview t={t} dismiss={() => setArticlePreviewOpen(false)} />
      )}

      <IosGroupedSection header={t.aiProvider}>
        <div
          role="radiogroup"
          aria-label={t.aiProvider}
          onKeyDown={choiceKeys}
          className="opt-providers grid grid-cols-5 gap-1.5 p-1.5"
        >
          {aiProviders.map((provider) => {
            const active = aiGroupingSettings.provider === provider.value
            return (
              <button
                key={provider.value}
                type="button"
                role="radio"
                aria-checked={active}
                tabIndex={active ? 0 : -1}
                onClick={() => {
                  if (!active) updateAiGroupingSettings({ provider: provider.value })
                }}
                data-provider={provider.value}
                className={`min-w-0 flex flex-col items-start rounded-[11px] px-3 py-2.5 text-left outline-none transition-[background-color,box-shadow,color,transform] duration-150 active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-[var(--ios-tint-ring)] ${
                  active
                    ? 'bg-[var(--ios-tint-soft)] shadow-[inset_0_0_0_1px_var(--ios-tint-ring)]'
                    : 'hover:bg-[var(--ios-fill-quaternary)]'
                }`}
              >
                <span className="mb-2 flex w-full items-start justify-between gap-1" aria-hidden="true">
                  <provider.icon
                    className="opt-provider-icon"
                    size={24}
                    weight={provider.value === 'gemini' ? 'fill' : 'duotone'}
                  />
                  {active && <CheckCircle size={17} weight="fill" className="text-[var(--ios-tint)]" />}
                </span>
                <span
                  className={`w-full truncate text-[13px] ${
                    active ? 'font-semibold text-[var(--ios-tint)]' : 'font-medium text-[var(--ios-label)]'
                  }`}
                >
                  {provider.label}
                </span>

                <span className="mt-1 w-full truncate text-[11px] text-[var(--ios-label-tertiary)]">
                  {provider.hint}
                </span>
              </button>
            )
          })}
        </div>
      </IosGroupedSection>

      <IosGroupedSection
        header={aiGroupingSettings.provider === 'chromeBuiltIn' ? t.connection.localTitle : t.credentials}
        footer={aiGroupingSettings.provider === 'chromeBuiltIn' ? undefined : t.aiApiKeyDesc}
      >
        {aiGroupingSettings.provider === 'chromeBuiltIn' ? (
          <>
            <IosListRow
              isLast
              icon={
                <IosGlyphWell tinted>
                  <Cpu size={15} weight="fill" />
                </IosGlyphWell>
              }
              title="Chrome Gemini Nano"
              description={t.aiChromeBuiltInDesc}
            />
            <AiConnectionTest provider="chromeBuiltIn" baseUrl="" model="" apiKey="" labels={t.connection} />
          </>
        ) : (
          <form onSubmit={(event) => event.preventDefault()} className="opt-credentials">
            {aiGroupingSettings.provider === 'compatible' && (
              <div className="space-y-1.5">
                <IosFieldLabel htmlFor="opt-ai-base-url">{t.aiBaseUrl}</IosFieldLabel>
                <IosInput
                  id="opt-ai-base-url"
                  name="aiBaseUrl"
                  mono
                  value={aiGroupingSettings.baseUrl}
                  onChange={(event) => void updateAiGroupingSettings({ baseUrl: event.target.value })}
                  placeholder="https://api.example.com/v1"
                />
              </div>
            )}
            <AiKeyFields
              key={aiGroupingSettings.provider}
              settings={settings}
              onChange={(apiKey) => updateAiGroupingSettings({ apiKey })}
              onModelChange={(model) => updateAiGroupingSettings({ model })}
            >
              <div className="opt-ai-model space-y-1.5">
                <IosFieldLabel htmlFor="opt-ai-model">{t.aiModel}</IosFieldLabel>
                <IosInput
                  id="opt-ai-model"
                  name="aiModel"
                  mono
                  value={aiGroupingSettings.model}
                  onChange={(event) => void updateAiGroupingSettings({ model: event.target.value })}
                  placeholder={
                    aiGroupingSettings.provider === 'openrouter'
                      ? OPENROUTER_AI_GROUPING_MODEL_PLACEHOLDER
                      : aiGroupingSettings.provider === 'gemini'
                        ? DEFAULT_GEMINI_AI_GROUPING_MODEL
                        : aiGroupingSettings.provider === 'openai'
                          ? DEFAULT_OPENAI_GROUPING_MODEL
                          : 'model'
                  }
                />
              </div>
            </AiKeyFields>
            {aiGroupingSettings.provider === 'openai' &&
              /^gpt-4\.1-mini(?:-2025-04-14)?$/.test(aiGroupingSettings.model.trim()) && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ios-separator)] py-2.5 text-xs text-[var(--ios-label-secondary)]">
                  <span>{t.oldOpenAI}</span>
                  <IosButton
                    variant="tinted"
                    onClick={() => updateAiGroupingSettings({ model: DEFAULT_OPENAI_GROUPING_MODEL })}
                  >
                    {t.switchModel.replace('{model}', DEFAULT_OPENAI_GROUPING_MODEL)}
                  </IosButton>
                </div>
              )}
          </form>
        )}
      </IosGroupedSection>

      <IosGroupedSection header={t.aiPrompt} footer={t.aiPromptDesc}>
        <IosListRow
          isLast
          title={t.customPrompt}
          description={
            <span className="two-line-clamp tw-opt-mono mt-1 text-[11.5px] leading-[1.5]">
              {aiGroupingSettings.customPrompt}
            </span>
          }
          chevron
          onClick={() => setEditorOpen(true)}
        />
      </IosGroupedSection>
      {editorOpen && (
        <AiPromptEditor
          settings={settings}
          dismiss={() => setEditorOpen(false)}
          onDone={(customPrompt) => {
            updateAiGroupingSettings({ customPrompt })
            setEditorOpen(false)
          }}
        />
      )}
    </div>
  )
}
