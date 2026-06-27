# VidBox 视频源列表

## 综合顶级资源站

| # | 源名称 | 特点 | API 地址 |
|---|--------|------|----------|
| 1 | 暴风采集 (BFZY) | 超过 14.4 万部影视资源，分类齐全，涵盖最新电影、电视剧、综艺和动漫，画质稳定、速度快 | `https://bfzyapi.com/api.php/provide/vod/` |
| 2 | 量子采集 (Liangzi) | 约 13.6 万部影视资源，网络连通性极佳，CDN 节点丰富，加载与首播缓冲时间极短 | `https://cj.lziapi.com/api.php/provide/vod/` |
| 3 | 非凡采集 (FeiFan) | 约 9.6 万部影视资源，国内公认最稳定的老牌资源站之一，高质量 m3u8 切片播放，几乎没有死链 | `https://api.ffzyapi.com/api.php/provide/vod/` |

## 高清特色资源站

| # | 源名称 | 特点 | API 地址 |
|---|--------|------|----------|
| 4 | 红牛采集 (HongNiu) | 以超清资源和极速播放著称，近期院线大片与热播网剧率先更新，很少夹杂滚动广告 | `https://www.hnzyapi.com/api.php/provide/vod/` |
| 5 | 快车采集 (Kuaiche) | 资源库更新频繁，与主流视频网站更新几乎同步，港剧、海外剧和美剧收录快速且画质极佳 | `https://caiji.kczyapi.com/api.php/provide/vod/` |
| 6 | 金鹰采集 (JinYing) | 线路备用能力极强，主打高码率播放源，画质通常高于普通切片资源站，适合大屏播放 | `https://jyzyapi.com/api.php/provide/vod/` |
| 7 | 卧龙采集 (WoLong) | 老牌大型采集站，经典老片、怀旧连续剧收录极其丰富，找老片首选源 | `https://collect.wolongzyw.com/api.php/provide/vod/` |

## 接口格式

所有源均为 **MacCMS（苹果CMS）** 标准 JSON API，支持以下调用方式：

```
# 获取视频列表
GET {base_url}?ac=list&pg=1

# 获取视频详情（含播放地址）
GET {base_url}?ac=detail&ids={视频ID}

# 搜索
GET {base_url}?ac=detail&wd={关键词}
```

## 添加方式

通过 VidBox API 批量添加：

```powershell
$body = @{
  name = "源名称"
  config = @{
    type = "maccms"
    base_url = "API地址"
  }
} | ConvertTo-Json -Depth 3

Invoke-RestMethod -Uri "http://127.0.0.1:3001/api/sources" `
  -Method POST -ContentType "application/json" `
  -Body ([System.Text.Encoding]::UTF8.GetBytes($body))
```

## 备注

- 所有源均为 MacCMS 标准接口，可互相替换 `base_url` 使用
- 部分源可能有 Cloudflare 防护，需要正确的 User-Agent
- 搜索功能可能存在频率限制
