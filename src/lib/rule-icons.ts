import { getMessages } from './i18n'
import { getRuleConditions } from './grouping'
import type { AutoGroupRule } from './types'
import { isRuleIconKey, type RuleIconKey } from './rule-icon-catalog'

// Specific sites take precedence over topics. A list of related sites such as
// "闲鱼和淘宝" still represents the whole category.
const services: [RuleIconKey, RegExp, RuleIconKey?][] = [
  ['github', /\b(?:github|githubusercontent)\b/, 'code'],
  ['gitlab', /\bgitlab\b/, 'code'],
  ['figma', /\bfigma\b/],
  ['notion', /\bnotion\b/],
  ['chrome', /\bchrome\b|浏览器扩展|谷歌浏览器/],
  ['openai', /\b(?:openai|chatgpt)\b/],
  ['wechat', /微信|公众号|\b(?:wechat|weixin)\b/, 'chat'],
  ['telegram', /电报|\b(?:telegram|t\.me)\b/, 'chat'],
  ['slack', /\bslack\b/, 'chat'],
  ['youtube', /油管|\b(?:youtube|youtu\.be)\b/, 'video'],
  ['spotify', /\bspotify\b/],
  ['drive', /谷歌云盘|\b(?:google drive|drive\.google)\b/, 'cloud'],
  ['google', /^(?:谷歌|google)(?:搜索| search)?$|(?:^|[/:])(?:www\.)?google\.com(?:[/?]|$)/],
  ['apple', /苹果官网|\bapple\b|^苹果$/],
  ['windows', /微软|\b(?:windows|microsoft)\b/],
  ['android', /安卓|\bandroid\b/],
  ['discord', /\bdiscord(?:app)?\b/, 'chat'],
  ['steam', /\b(?:steam|steampowered|steamcommunity)\b/],
  ['reddit', /\breddit\b/, 'chat'],
  ['instagram', /\binstagram\b/, 'chat'],
  ['twitter', /推特|\b(?:twitter|x\.com)\b/, 'chat'],
  ['tiktok', /抖音|\b(?:tiktok|douyin)\b/, 'video'],
  ['whatsapp', /\b(?:whatsapp|wa\.me)\b/, 'chat'],
  ['linkedin', /领英|\blinkedin\b/],
  ['pinterest', /\bpinterest\b/],
  ['dropbox', /\bdropbox\b/, 'cloud'],
  ['amazon', /亚马逊|\bamazon\b/, 'shopping'],
  ['paypal', /贝宝|\bpaypal\b/, 'payments'],
  ['stripe', /\bstripe\b/, 'payments'],
  ['twitch', /\btwitch\b/, 'video'],
  ['bilibili', /哔哩|b\s*站|\b(?:bilibili|b23\.tv)\b/, 'video'],
  ['xiaohongshu', /小红书|\b(?:xiaohongshu|xhslink|xhs|rednote)\b/, 'chat'],
  ['xianyu', /闲鱼|\b(?:goofish|xianyu)\b/, 'shopping'],
  ['taobao', /淘宝|\btaobao\b/, 'shopping'],
  ['zhihu', /知乎|\bzhihu\b/],
  ['baidu', /^百度(?:搜索)?$|(?:^|[/:])(?:www\.)?baidu\.com(?:[/?]|$)/],
  ['local', /本地开发|本地服务|\b(?:localhost|local dev|127\.0\.0\.1|0\.0\.0\.0)\b|\[::1\]/],
]

function serviceFor(text: string) {
  let match: RuleIconKey | undefined
  let family: RuleIconKey | undefined
  for (const [key, pattern, category] of services) {
    if (match && category !== family) continue
    if (!pattern.test(text)) continue
    if (!category) return key
    if (match) return category
    match = key
    family = category
  }
  return match
}

const topics: [RuleIconKey, RegExp][] = [
  ['mail', /邮箱|邮件|\b(?:mail|email|gmail|outlook|inbox)\b/],
  ['calendar', /日程|日历|\b(?:calendar|schedule)\b/],
  ['meeting', /会议|\b(?:meetings?|zoom|meet\.google)\b/],
  ['tasks', /待办|任务清单|\b(?:todo|to-do|task list|todoist)\b/],
  ['team', /团队|协作|\bteams?\b/],
  ['chart', /数据分析|统计|报表|\b(?:analytics|charts?|reports?)\b/],
  ['table', /表格|\b(?:excel|sheets?|spreadsheets?)\b/],
  ['slides', /演示文稿|幻灯片|\b(?:slides|powerpoint|pptx?)\b/],
  ['pdf', /\bpdf\b/],
  ['translate', /翻译|\b(?:translate|translator|deepl)\b/],
  ['study', /学习|课程|教育|\b(?:study|courses?|learning|coursera)\b/],
  ['research', /学术|论文|研究|\b(?:research|arxiv|scholar|pubmed)\b/],
  ['writing', /写作|写稿|\bwriting\b/],
  ['files', /附件|文件管理|\bfiles\b/],
  [
    'shopping',
    /购物|电商|商城|京东|拼多多|天猫|\b(?:shopping|shops?|stores?|jd|tmall|ebay|aliexpress|1688|pinduoduo)\b/,
  ],
  ['podcast', /播客|\bpodcasts?\b/],
  ['live', /直播|\blivestream\b/],
  ['film', /影视|电影|\b(?:movies?|films?|imdb)\b/],
  ['video', /视频|流媒体|快手|\b(?:videos?|streaming|netflix|vimeo|youku|iqiyi|kuaishou)\b/],
  ['audio', /音频|耳机|\baudio\b/],
  ['music', /音乐|听歌|\b(?:music|soundcloud|kugou)\b/],
  ['games', /游戏|电竞|\b(?:games?|gaming|epicgames)\b/],
  ['payments', /支付|付款|\b(?:payments?|alipay)\b/],
  ['stocks', /股票|证券|基金|\b(?:stocks?|tradingview)\b/],
  ['finance', /账单|财务|金融|银行|\b(?:finance|banking|bank)\b/],
  ['travel', /旅行|旅游|航班|机票|\b(?:travel|flights?|trip)\b/],
  ['food', /美食|餐饮|外卖|\b(?:food|recipes?|restaurants?|meituan)\b/],
  ['maps', /地图|导航|\b(?:maps?|amap)\b/],
  ['delivery', /快递|物流|\b(?:delivery|shipping|kuaidi100)\b/],
  ['fitness', /健身|锻炼|\bfitness\b/],
  ['car', /汽车|用车|\bcars?\b/],
  ['hotel', /酒店|住宿|\b(?:hotels?|booking|airbnb)\b/],
  ['health', /健康|医院|医疗|\b(?:health|medical|hospital)\b/],
  ['coffee', /咖啡|\bcoffee\b/],
  ['ticket', /票务|门票|\btickets?\b/],
  ['weather', /天气|气象|\bweather\b/],
  ['gift', /礼物|礼品|\bgifts?\b/],
  ['bike', /骑行|自行车|\b(?:cycling|bikes?)\b/],
  ['pets', /宠物|\bpets?\b/],
  [
    'ai',
    /人工智能|大模型|豆包|通义|智谱|\b(?:ai|gpt|llms?|claude|gemini|deepseek|kimi|doubao|perplexity|copilot|anthropic|qwen)\b/,
  ],
  ['palette', /配色|色板|\b(?:palette|coolors)\b/],
  ['illustration', /绘画|插画|\b(?:painting|illustration)\b/],
  ['camera', /摄影|相机|\b(?:camera|photography)\b/],
  ['design', /设计|原型|创意|\b(?:design|sketch|canva|dribbble|behance|framer)\b/],
  ['notes', /笔记|备忘|知识管理|语雀|\b(?:notes?|notebooks?|obsidian|yuque|evernote)\b/],
  ['docs', /文档|指南|知识库|教程|资料|\b(?:docs?|documentation|guide|manual|wiki|wikipedia|reference|books?)\b/],
  ['images', /图片|相册|静态资源|素材|\b(?:images?|img|photos?|assets?|unsplash|png|jpe?g|svg|webp)\b/],
  ['cloud', /网盘|云盘|云存储|夸克|\b(?:onedrive|icloud|pan\.baidu|quark)\b/],
  ['chat', /聊天|消息|社交|沟通|\b(?:chat|messages?|social|weibo)\b/],
  ['terminal', /终端|命令行|\b(?:terminal|ssh|shell)\b/],
  ['bug', /缺陷|工单|\b(?:bugs?|issues?)\b/],
  ['api', /接口|\b(?:api|postman|swagger)\b/],
  ['database', /数据库|\b(?:database|mysql|postgres|redis|mongodb|sql)\b/],
  ['server', /服务器|主机|\b(?:servers?|nas|synology)\b/],
  ['chip', /芯片|硬件|\b(?:cpu|hardware)\b/],
  ['git', /版本管理|\bgit\b/],
  ['container', /容器|\b(?:docker|kubernetes|k8s)\b/],
  ['wifi', /无线网络|\bwi-?fi\b/],
  ['security', /安全|\bsecurity\b/],
  ['key', /密码|密钥|\b(?:passwords?|1password|bitwarden)\b/],
  ['mobile', /移动端|手机|\bmobile\b/],
  ['network', /网络|\bnetwork\b/],
  ['robot', /机器人|\b(?:bots?|robots?)\b/],
  ['deploy', /部署|\b(?:deploy|deployment|vercel|netlify)\b/],
  ['code', /编程|代码|开发|仓库|\b(?:code|dev|developer|coding|gitee|stackoverflow|npmjs|vscode)\b/],
  ['tools', /工具|\btools?\b/],
  ['cloud', /\bcloud\b/],
  ['news', /新闻|资讯|阅读|博客|\b(?:news|blogs?|feeds?|rss|medium)\b/],
  ['search', /搜索|\b(?:search|baidu|bing|google|duckduckgo)\b/],
  ['work', /工作|办公|项目|飞书|钉钉|\b(?:work|office|projects?|jira|trello|feishu|larksuite|dingtalk)\b/],
  ['folder', /文件|目录|\b(?:file|folders?)\b/],
  ['bookmark', /书签|稍后读|\bbookmarks?\b/],
  ['star', /收藏|星标|\b(?:favourites?|favorites?|starred)\b/],
  ['heart', /喜欢|喜爱|\b(?:likes?|love|heart)\b/],
  ['tag', /标签|\btags?\b/],
  ['clock', /时钟|历史记录|\b(?:clock|history)\b/],
  ['globe', /海外站点|全球|\bglobal\b/],
  ['link', /链接|\blinks?\b/],
  ['home', /主页|首页|\bhomepage\b/],
  ['pin', /置顶|\bpinned\b/],
  ['lock', /隐私|私密|\b(?:private|privacy)\b/],
  ['idea', /灵感|\b(?:ideas?|inspiration)\b/],
  ['rocket', /火箭|\brocket\b/],
]

function normalize(text: string) {
  // Treat regexes as text. Only unescape punctuation used in URLs.
  return text
    .toLowerCase()
    .replace(/^\^|\$$/g, '')
    .replace(/\\([.[\]/])/g, '$1')
    .replaceAll('_', ' ')
}

function topicFor(text: string) {
  return topics.find(([, pattern]) => pattern.test(text))?.[0]
}

const generic = new Set<RuleIconKey>(['work', 'folder', 'tag', 'code', 'search', 'tools'])

export function inferRuleIcon(rule: AutoGroupRule): RuleIconKey {
  const name = normalize(rule.name)
  const group = normalize(rule.groupTitle)
  const namedService = serviceFor(name) ?? serviceFor(group)
  if (namedService) return namedService

  // Keep meaningful category names for collections. For broad names like "Work" or
  // "Code", prefer a specific website across all conditions to a generic fallback.
  const topic = topicFor(name) ?? topicFor(group)
  if (topic && !generic.has(topic)) return topic
  let fallback: RuleIconKey | undefined
  for (const { pattern } of getRuleConditions(rule)) {
    const text = normalize(pattern)
    const service = serviceFor(text)
    if (service) return service
    fallback ??= topicFor(text)
  }
  return fallback ?? topic ?? 'browser'
}

const defaultNames = [getMessages('zh').newRule, getMessages('en').newRule]

function initialFor(rule: AutoGroupRule) {
  const name = rule.name.trim()
  const candidates = [
    defaultNames.includes(name) ? '' : name,
    rule.groupTitle,
    ...getRuleConditions(rule).map(({ pattern }) => pattern),
  ]
  for (const text of candidates) {
    const value = normalize(text.trim()).replace(/^\^?(?:https?\??:\/\/)?(?:www\.)?/, '')
    if (value === 'example.com') continue
    const letter = value.match(/[\p{L}\p{N}]/u)?.[0]
    if (letter) return letter.toUpperCase()
  }
}

export function automaticRuleIcon(rule: AutoGroupRule) {
  const key = inferRuleIcon(rule)
  return { key, initial: key === 'browser' ? initialFor(rule) : undefined }
}

export function resolveRuleIcon(rule: AutoGroupRule) {
  return isRuleIconKey(rule.icon) ? { key: rule.icon, initial: undefined } : automaticRuleIcon(rule)
}
