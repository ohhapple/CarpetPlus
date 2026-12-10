---
title: 多人音乐频道
sidebar_position: 6
---

# 多人音乐频道

多人一起听需要同时开启：

```text
/carpet CarpetPlusNetwork true
/carpet AmethystShardMusicChannel true
```

## 服务端权威

服务端负责：

- 频道创建和成员关系；
- 当前歌曲和播放进度；
- 共享队列；
- 权限检查；
- 客户端能力记录；
- 功能安全降级。

客户端能力只决定界面允许显示哪些操作，最终权限始终由服务端判断。

## 兼容性

- CarpetPlus 使用握手协商双方支持的功能。
- 新客户端连接旧服务端时，只启用旧服务端支持的功能。
- 旧客户端连接新服务端时，新功能不会发送给不支持的客户端。
