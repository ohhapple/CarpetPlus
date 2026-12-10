---
title: 命令
sidebar_position: 4
---

# 命令

## `/getPlayerFps`

请求在线客户端的渲染帧率。

```text
/getPlayerFps <player>
/getPlayerFps help
```

条件：

- `GetPlayerFps` 规则允许执行者使用；
- 目标客户端支持 CarpetPlus FPS 查询；
- CarpetPlus 网络处理处于可用状态。

## `/getPlayerModList`

获取在线玩家的模组清单。

```text
/getPlayerModList <player>
/getPlayerModList help
```

条件：

- `CarpetPlusNetwork` 已开启；
- `GetPlayerModList` 规则允许执行者使用；
- 目标客户端已完成 CarpetPlus 握手并发送模组清单。

清单包含模组 ID、版本、类型和父模组 ID。

## 规则 GUI 按键

默认按键为 `V`，可在原版按键设置中的 **CarpetPlus** 分类下修改。

条件：

- `CarpetPlusNetwork` 已开启；
- 玩家拥有编辑或查看规则所需的权限。
