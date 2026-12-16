# 应用入口

MarketVerse 在浏览器中绘制城市，用本机服务读取行情。第一次运行请从[仓库根目录](../README.md)安装依赖。开发时运行 `pnpm dev`，打开 [127.0.0.1:5173](http://127.0.0.1:5173/)。

| 要找的功能                                                       | 从这里开始                                                                                                                  |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| 页面入口与视图切换                                               | [主界面](web/src/App.tsx)                                                                                                   |
| 美股、港股、A 股和加密资产的街区                                 | [市场版图](web/src/world/Atlas.tsx)                                                                                         |
| 持仓、估值与建造回放                                             | [个人城市](web/src/empire/)                                                                                                 |
| 天气和摄影                                                       | [城市探索](web/src/explore/)                                                                                                |
| 分享预览与城市展馆                                               | [社区界面](web/src/community/) 和 [社区服务](gateway/src/community/)                                                        |
| 本机行情接口、文件读取和服务配置                                 | [本机网关](gateway/src/)                                                                                                    |
| [公网展馆](https://marketverse-cities.perfectcube2.chatgpt.site) | [网页入口](web/exhibit.html)、[交互](web/src/exhibit.ts)、[公开接口](gateway/src/exhibit.ts)、[数据表](gateway/exhibit.sql) |
| 不依赖网关的单文件试玩                                           | [离线入口](web/src/standalone.ts)                                                                                           |

调整楼体造型、报价解析或账本计算时，请查看[共享包分工](../packages/README.md)。行情凭据只在本机服务端配置。开发和预览共用 5173 端口，切换前先关闭当前服务。
