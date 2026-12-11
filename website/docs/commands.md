---
title: 命令
sidebar_position: 3
---

# {red}命令{/red}

## {red}`/getPlayerFps`{/red}

请求在线客户端的渲染帧率。

```red
/getPlayerFps <player>
/getPlayerFps help
```

条件：

- {cyan}`GetPlayerFps`{/cyan} 规则允许执行者使用；
- 目标客户端 {green}支持{/green} CarpetPlus FPS 查询；
- CarpetPlus 网络处理处于 {green}可用状态{/green}。

## {red}`/getPlayerModList`{/red}

获取在线玩家的模组清单。

```red
/getPlayerModList <player>
/getPlayerModList help
```

条件：

- {cyan}`CarpetPlusNetwork`{/cyan} {green}已开启{/green}；
- {cyan}`GetPlayerModList`{/cyan} 规则允许执行者使用；
- 目标客户端 {green}已完成{/green} CarpetPlus 握手并发送模组清单。

清单包含模组 ID、版本、类型和父模组 ID。

## 规则 GUI 按键

默认按键为 {yellow}`V`{/yellow}，可在原版按键设置中的 {purple}**CarpetPlus**{/purple} 分类下修改。

条件：

- {cyan}`CarpetPlusNetwork`{/cyan} {green}已开启{/green}；
- 玩家拥有编辑或查看规则所需的权限。
