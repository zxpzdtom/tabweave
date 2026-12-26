// Icon keys are persisted in rules. Names and search aliases may change independently.
export const ICON_CATEGORIES = {
  general: { zh: '通用', en: 'General' },
  work: { zh: '办公', en: 'Work' },
  tech: { zh: '开发', en: 'Tech' },
  media: { zh: '影音', en: 'Media' },
  life: { zh: '生活', en: 'Life' },
  sites: { zh: '网站', en: 'Sites' },
} as const

export type IconCategory = keyof typeof ICON_CATEGORIES
export const CATEGORY_KEYS = Object.keys(ICON_CATEGORIES) as IconCategory[]

function icon(category: IconCategory, zh: string, en: string, aliases = '') {
  return { category, zh, en, aliases }
}

export const RULE_ICONS = {
  browser: icon('general', '网页', 'Web', '浏览器 上网'),
  folder: icon('general', '文件夹', 'Folder', '文件 目录'),
  work: icon('general', '工作', 'Work', '办公 项目'),
  star: icon('general', '收藏', 'Favorites', '星标 starred'),
  heart: icon('general', '喜欢', 'Likes', '爱心 love'),
  tag: icon('general', '标签', 'Tag', '标记'),
  search: icon('general', '搜索', 'Search', '查询 查找'),
  cloud: icon('general', '云盘', 'Cloud', '网盘 夸克 onedrive icloud'),
  ai: icon('general', 'AI 助手', 'AI', '大模型 人工智能 claude gemini deepseek 豆包'),
  bookmark: icon('general', '书签', 'Bookmark', '稍后读'),
  clock: icon('general', '时间', 'Time', '时钟 历史'),
  globe: icon('general', '全球', 'Globe', '地球 海外 世界'),
  link: icon('general', '链接', 'Link', '网址 url'),
  home: icon('general', '首页', 'Home', '主页 家'),
  pin: icon('general', '置顶', 'Pinned', '固定 图钉'),
  lock: icon('general', '私密', 'Private', '锁 隐私'),
  idea: icon('general', '灵感', 'Ideas', '灯泡'),
  rocket: icon('general', '火箭', 'Rocket', '启动 发布'),

  docs: icon('work', '文档', 'Docs', '知识库 资料 阅读'),
  notes: icon('work', '笔记', 'Notes', '备忘录 语雀'),
  mail: icon('work', '邮件', 'Mail', '邮箱 email gmail outlook'),
  calendar: icon('work', '日历', 'Calendar', '日程'),
  chat: icon('work', '聊天', 'Chat', '消息 社交'),
  finance: icon('work', '财务', 'Finance', '钱包 账单'),
  tasks: icon('work', '待办', 'Tasks', '任务 清单 todo'),
  meeting: icon('work', '会议', 'Meeting', '视频会 zoom'),
  team: icon('work', '团队', 'Team', '成员 协作'),
  chart: icon('work', '报表', 'Charts', '数据 统计 分析'),
  table: icon('work', '表格', 'Sheets', 'excel'),
  slides: icon('work', '演示', 'Slides', 'ppt 演讲'),
  pdf: icon('work', 'PDF', 'PDF', '文件 阅读'),
  translate: icon('work', '翻译', 'Translate', '语言'),
  study: icon('work', '学习', 'Study', '教育 课程 学校'),
  research: icon('work', '研究', 'Research', '论文 学术'),
  writing: icon('work', '写作', 'Writing', '创作 编辑'),
  files: icon('work', '文件', 'Files', '附件'),

  code: icon('tech', '代码', 'Code', '编程 开发'),
  local: icon('tech', '本地开发', 'Local', 'localhost 127.0.0.1'),
  terminal: icon('tech', '终端', 'Terminal', '命令行 shell ssh'),
  bug: icon('tech', '缺陷', 'Bugs', '工单 调试 issues'),
  api: icon('tech', '接口', 'API', '调试 postman'),
  database: icon('tech', '数据库', 'Database', '存储 mysql sql'),
  server: icon('tech', '服务器', 'Server', '主机 nas'),
  chip: icon('tech', '芯片', 'CPU', '硬件 处理器'),
  git: icon('tech', '版本管理', 'Git', '分支 仓库'),
  container: icon('tech', '容器', 'Docker', '部署'),
  wifi: icon('tech', '无线网络', 'Wi-Fi', 'wifi 信号'),
  security: icon('tech', '安全', 'Security', '盾牌'),
  key: icon('tech', '密钥', 'Keys', '钥匙 密码'),
  mobile: icon('tech', '移动端', 'Mobile', '手机'),
  network: icon('tech', '网络', 'Network', '结构 拓扑'),
  robot: icon('tech', '机器人', 'Bot', '自动化'),
  tools: icon('tech', '工具', 'Tools', '扳手'),
  deploy: icon('tech', '部署', 'Deploy', '发布 上线'),

  design: icon('media', '设计', 'Design', '原型 创意'),
  images: icon('media', '图片', 'Images', '相册 素材'),
  video: icon('media', '视频', 'Video', '流媒体'),
  music: icon('media', '音乐', 'Music', '听歌'),
  games: icon('media', '游戏', 'Games', '电竞'),
  camera: icon('media', '摄影', 'Camera', '相机 拍照'),
  palette: icon('media', '配色', 'Palette', '颜色 色板'),
  film: icon('media', '电影', 'Movies', '影视 胶片'),
  audio: icon('media', '音频', 'Audio', '耳机'),
  podcast: icon('media', '播客', 'Podcast', '麦克风'),
  live: icon('media', '直播', 'Live', '频道'),
  illustration: icon('media', '绘画', 'Art', '插画 画笔'),

  shopping: icon('life', '购物', 'Shopping', '电商 商城 京东'),
  news: icon('life', '资讯', 'News', '新闻 博客'),
  travel: icon('life', '旅行', 'Travel', '机票 航班 旅游'),
  food: icon('life', '美食', 'Food', '餐饮 外卖'),
  maps: icon('life', '地图', 'Maps', '导航'),
  delivery: icon('life', '快递', 'Delivery', '物流 包裹'),
  payments: icon('life', '支付', 'Payment', '信用卡 付款'),
  stocks: icon('life', '股票', 'Stocks', '投资 基金'),
  fitness: icon('life', '健身', 'Fitness', '运动'),
  car: icon('life', '汽车', 'Car', '驾驶 出行'),
  hotel: icon('life', '酒店', 'Hotel', '住宿 预订'),
  health: icon('life', '健康', 'Health', '医疗 医院'),
  coffee: icon('life', '咖啡', 'Coffee', '休息'),
  ticket: icon('life', '票务', 'Tickets', '演出 门票'),
  weather: icon('life', '天气', 'Weather', '气象'),
  gift: icon('life', '礼物', 'Gift', '礼品'),
  bike: icon('life', '骑行', 'Cycling', '自行车 单车'),
  pets: icon('life', '宠物', 'Pets', '狗'),

  github: icon('sites', 'GitHub', 'GitHub', '代码 仓库'),
  gitlab: icon('sites', 'GitLab', 'GitLab', '代码 仓库'),
  figma: icon('sites', 'Figma', 'Figma', '设计'),
  notion: icon('sites', 'Notion', 'Notion', '笔记 文档'),
  chrome: icon('sites', 'Chrome', 'Chrome', '谷歌浏览器 扩展'),
  openai: icon('sites', 'OpenAI', 'OpenAI', 'chatgpt gpt ai'),
  wechat: icon('sites', '微信', 'WeChat', '公众号 weixin'),
  telegram: icon('sites', 'Telegram', 'Telegram', '电报 tg t.me'),
  slack: icon('sites', 'Slack', 'Slack', '沟通'),
  youtube: icon('sites', 'YouTube', 'YouTube', '油管 视频 youtu.be'),
  spotify: icon('sites', 'Spotify', 'Spotify', '音乐'),
  drive: icon('sites', '谷歌云盘', 'Drive', 'google googledrive drive.google'),
  google: icon('sites', '谷歌', 'Google', '搜索'),
  apple: icon('sites', '苹果', 'Apple', 'ios mac'),
  windows: icon('sites', 'Windows', 'Windows', 'microsoft 视窗 微软'),
  android: icon('sites', '安卓', 'Android', '手机'),
  discord: icon('sites', 'Discord', 'Discord', '频道 聊天'),
  steam: icon('sites', 'Steam', 'Steam', '游戏 steampowered'),
  reddit: icon('sites', 'Reddit', 'Reddit', '论坛'),
  instagram: icon('sites', 'Instagram', 'Instagram', 'ins 照片'),
  twitter: icon('sites', 'X', 'X', '推特 x.com'),
  tiktok: icon('sites', '抖音', 'TikTok', 'douyin 短视频'),
  whatsapp: icon('sites', 'WhatsApp', 'WhatsApp', '聊天'),
  linkedin: icon('sites', '领英', 'LinkedIn', '招聘'),
  pinterest: icon('sites', 'Pinterest', 'Pinterest', '灵感 图片'),
  dropbox: icon('sites', 'Dropbox', 'Dropbox', '网盘'),
  amazon: icon('sites', '亚马逊', 'Amazon', '电商 购物'),
  paypal: icon('sites', 'PayPal', 'PayPal', '贝宝 支付'),
  stripe: icon('sites', 'Stripe', 'Stripe', '支付'),
  twitch: icon('sites', 'Twitch', 'Twitch', '游戏 直播'),
  bilibili: icon('sites', 'B 站', 'Bilibili', '哔哩哔哩 b23.tv 视频'),
  xiaohongshu: icon('sites', '小红书', 'RedNote', 'xhs xhslink 笔记'),
  xianyu: icon('sites', '闲鱼', 'Xianyu', 'goofish 二手 电商 购物'),
  taobao: icon('sites', '淘宝', 'Taobao', '电商 购物'),
  zhihu: icon('sites', '知乎', 'Zhihu', '问答'),
  baidu: icon('sites', '百度', 'Baidu', '搜索'),
}

export type RuleIconKey = keyof typeof RULE_ICONS
export const RULE_ICON_KEYS = Object.keys(RULE_ICONS) as RuleIconKey[]

export function isRuleIconKey(value: unknown): value is RuleIconKey {
  return typeof value === 'string' && Object.hasOwn(RULE_ICONS, value)
}

function searchText(text: string) {
  return text.toLowerCase().replace(/[\s-]+/g, '')
}

export function filterRuleIcons(query: string, category: IconCategory | 'all' = 'all') {
  const term = searchText(query)
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('/')[0]
    .replace(/\.com$/, '')
  const exact: RuleIconKey[] = []
  const matches: RuleIconKey[] = []
  for (const key of RULE_ICON_KEYS) {
    const entry = RULE_ICONS[key]
    if (category !== 'all' && category !== entry.category) continue
    if (!term) {
      matches.push(key)
      continue
    }
    const names = [key, entry.zh, entry.en].map(searchText)
    if (names.includes(term)) exact.push(key)
    else if ([...names, ...entry.aliases.split(' ')].some((word) => word.includes(term))) matches.push(key)
  }
  // Enter picks the first result. Put the named icon ahead of related aliases.
  return [...exact, ...matches]
}
