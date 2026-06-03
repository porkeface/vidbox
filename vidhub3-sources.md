# VidHub3 视频源接口调研报告

## 1. 网站基本信息

| 项目 | 内容 |
|------|------|
| 网址 | `https://vidhub3.top` |
| CMS 系统 | **MacCMS（苹果CMS）** |
| 发布页 | `https://vidhub.link/` |
| 备用域名 | `vidhub2.top`, `vidhub4.cc`, `vidhub.me`, `vidhub.tv` |
| 静态资源 | `http://vidhub3.top/mxstatic/image/logo2.png` |
| 反爬机制 | Cloudflare 保护 + 搜索验证码（5秒间隔） |

---

## 2. 页面路由接口（MacCMS 标准）

### 2.1 列表/分类

| 功能 | URL 模式 |
|------|---------|
| 电影 | `https://vidhub3.top/vodshow/1--------{page}---.html` |
| 连续剧 | `https://vidhub3.top/vodshow/2--------{page}---.html` |
| 综艺 | `https://vidhub3.top/vodshow/3--------{page}---.html` |
| 动漫 | `https://vidhub3.top/vodshow/4--------{page}---.html` |

### 2.2 详情/播放

| 功能 | URL 模式 |
|------|---------|
| 视频详情 | `https://vidhub3.top/voddetail/{id}.html` |
| 视频播放 | `https://vidhub3.top/vodplay/{id}-{线路}-{集数}.html` |
| 搜索 | `https://vidhub3.top/vodsearch/-------------.html?wd={关键词}` |
| 验证码页 | `https://vidhub3.top/verify/index.html` |

### 2.3 搜索接口

```
POST https://vidhub3.top/vodsearch/-------------.html
Body: vod_search_verify_code={验证码}&wd={搜索词}
```

搜索频率限制：5秒间隔，需要验证码。

### 2.4 MacCMS JSON API（标准接口）

```
# 详情模式（含播放地址）
https://vidhub3.top/api.php/provide/vod/?ac=detail&ids=213593

# 列表模式
https://vidhub3.top/api.php/provide/vod/?ac=list&pg=1

# 搜索
https://vidhub3.top/api.php/provide/vod/?ac=detail&wd=搜索词

# JSON 格式
https://vidhub3.top/api.php/provide/vod/at/json/?ac=list
https://vidhub3.top/api.php/provide/vod/at/json/?ac=detail&ids=213593
```

---

## 3. 已知的开源配置/规则

### 3.1 GitHub 仓库

| 仓库 | 用途 | 关键文件 |
|------|------|---------|
| [ljun223/reader3](https://github.com/ljun223/reader3) | 阅读（legado）App 源 | `vidhub.json`, `source.json` |
| [honglang2023/uzVideo-extensions-beta](https://github.com/honglang2023/uzVideo-extensions-beta) | uzVideo 嗅探扩展 | `vod/xt/[嗅]VidHub.js` |
| [Czyou201314/Zyou](https://github.com/Czyou201314/Zyou) | 嗅探规则 | `CC/Vid.js` |
| [ay20121ay/ay20121ay.github.io](https://github.com/ay20121ay/ay20121ay.github.io) | VidHub App biu 源 | `xbiubiu/Vidhub视频库.txt` |
| [jyuxkw/dingding](https://github.com/jyuxkw/dingding) | VidHub App biu 源 | `biu自定义/vidhub.txt` |

### 3.2 直接可用的源链接

```
# VidHub App（biu 格式）
https://raw.githubusercontent.com/ay20121ay/ay20121ay.github.io/main/xbiubiu/Vidhub视频库.txt
https://raw.githubusercontent.com/jyuxkw/dingding/main/biu自定义/vidhub.txt

# 阅读 App（legado/reader3 格式）
https://raw.githubusercontent.com/ljun223/reader3/main/vidhub.json
```

---

## 4. VidHub App 自定义源格式（biu 格式）

VidHub iPad App 支持通过「设置 → 文件源管理 → 添加 URL」导入自定义爬虫规则。格式如下：

```json
{
  "name": "VidHub影视",
  "url": "https://vidhub3.top",
  "tihuan": "cnzz.com",
  "fenlei": "电影$/vodshow/1--------#连续剧$/vodshow/2--------#综艺$/vodshow/3--------#动漫$/vodshow/4--------",
  "houzhui": "---.html",
  "shifouercijiequ": "0",
  "jiequqian": "空",
  "jiequhou": "空",
  "jiequshuzuqian": "class=\"module-item-pic\"",
  "jiequshuzuhou": "alt=",
  "tupianqian": "data-src=\"",
  "tupianhou": "\"",
  "biaotiqian": "title=\"",
  "biaotihou": "\"",
  "lianjieqian": "href=\"",
  "lianjiehou": "\"",
  "sousuoqian": "/ajax/suggest?mid=1&wd=",
  "sousuohou": "&limit=500",
  "sousuohouzhui": "/voddetail/",
  "ssmoshi": "0",
  "sousuoshifouercijiequ": "0",
  "jspic": "pic",
  "jsname": "name",
  "jsid": "id",
  "ssjiequqian": "空",
  "ssjiequhou": "空",
  "ssjiequshuzuqian": "空",
  "ssjiequshuzuhou": "空",
  "sstupianqian": "空",
  "sstupianhou": "空",
  "ssbiaotiqian": "空",
  "ssbiaotihou": "空",
  "sslianjieqian": "空",
  "sslianjiehou": "空",
  "bfjiequshuzuqian": "class=\"scroll-content",
  "bfjiequshuzuhou": "</div>",
  "zhuangtaiqian": "class=\"module-item-text\">",
  "zhuangtaihou": "</div>",
  "daoyanqian": "导演：</span>",
  "daoyanhou": "</div>",
  "zhuyanqian": "主演：</span>",
  "zhuyanhou": "</div>",
  "juqingqian": "剧情：</span>",
  "juqinghou": "收起"
}
```

### 关键字段说明

| 字段 | 含义 |
|------|------|
| `url` | 网站主页地址 |
| `fenlei` | 分类列表，`$` 前是分类名，后是路径模板，`#` 分隔多个分类 |
| `houzhui` | 分类页后缀，拼在页码后面 |
| `jiequshuzuqian/后` | 截取视频列表的 HTML 起止标记 |
| `tupianqian/后` | 从列表项中提取封面图的标记 |
| `biaotiqian/后` | 从列表项中提取标题的标记 |
| `lianjieqian/后` | 从列表项中提取链接的标记 |
| `sousuoqian/后` | 搜索接口路径模板，拼在 `url` 后面 |
| `bfjiequshuzuqian/后` | 播放页截取播放源列表的标记 |
| `shifouercijiequ` | 是否需要二次截取（0=否） |

---

## 5. uZ 觉（uzVideo）嗅探规则格式

uzVideo App 使用 JS 脚本进行嗅探，核心配置：

```javascript
const webSite = 'https://vidhub3.top'
const searchUrl = '@{webSite}/vodsearch/-------------.html?wd=@{searchWord}'
const videoDetailPage = '@{webSite}/voddetail/213593.html'
const videoPlayPage = '@{webSite}/vodplay/213593-1-1.html'

const firstClass = [
    { name: '电影', id: '@{webSite}/vodshow/1--------@{page}---.html' },
    { name: '连续剧', id: '@{webSite}/vodshow/2--------@{page}---.html' },
    { name: '综艺', id: '@{webSite}/vodshow/3--------@{page}---.html' },
    { name: '动漫', id: '@{webSite}/vodshow/4--------@{page}---.html' }
]
```

完整文件：`honglang2023/uzVideo-extensions-beta:vod/xt/[嗅]VidHub.js`

---

## 6. 阅读 App（legado/reader3）源规则

存储在 `ljun223/reader3:vidhub.json`，包含：

- 分类规则：`电影::/vodshow/1-----------.html` 等
- 搜索：通过 `vodsearch` 页面，带验证码处理
- 播放页解析：通过 iframe 提取播放地址
- 版本管理：自动检查订阅源更新

---

## 7. 备注

- `vidhub3.top` 和 `vidhub.cc` 是同一系列站点，源规则可通用（改 `url` 字段即可）
- 搜索功能有验证码和频率限制，部分 App 规则中包含验证码自动识别逻辑
- 网站有 Cloudflare 防护，直接 curl 会返回 403，需要浏览器环境或正确的 UA
- 这些源规则适用于：VidHub App、TVBox、uzVideo、阅读（legado）、影视工场等
