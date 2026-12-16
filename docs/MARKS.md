# 楼体标识与第三方素材声明

城市优先用图形识别公司。只在本机绘制，打开名单、持仓或回放都不会向第三方请求图标。楼牌的底色仅方便辨认，不表示涨跌。榜单的公司详情注明图形类型和网站域名。

## v2.0 离线公司图集

[市值 500](TOP500.md)默认按公司查看。下表统计 2026 年 12 月版的随包素材，每个市场 500 家。公司网站有时使用产品、集团标识或字标，网站图标不等同于注册商标。已抽查图集，未逐家取得品牌方确认。

| 市场 | 品牌图形或字标 | 公司网站图标 | 行业图形 |
| --- | ---: | ---: | ---: |
| 美股 | 127 | 321 | 52 |
| A 股 | 2 | 354 | 144 |
| 港股 | 14 | 371 | 115 |
| 总计 | 143 | 1,046 | 311 |

按挂牌查看时，三地 1,500 条记录中 1,190 条有品牌或网站图形。图集只嵌入与公司匹配的缩略图，保留宽高比，并按交易所、品种、代码、币种匹配。相同集团可能共用一个图标。无法确认的标识、图集解码失败或缺图时，榜单公司使用本项目绘制的 67 种行业图形之一。点击楼体仍可看到代码和名称。

- 原有 60 个离线矢量包含 25 个公司标识及 35 个加密资产标识。来源和许可见下文。
- 新增素材来自公司公开网站及 [LogoAPI.sh](https://logoapi.sh/terms)、[Icon Horse](https://icon.horse/docs.html) 的免费应用接口。域名参考[挂牌资料](TOP500.md)，并对部分官网进行校正。下载仅发生在准备发行素材时。请勿将随包图集用于另建标识服务。
- `packages/city-engine/src/stockMarks.ts` 的每条记录依次为图块序号、来源和域名。B 和 V 表示 LogoAPI.sh 的品牌图及证券图包，L 表示该服务的网站图标，H 表示 Icon Horse，S 表示从官网取得。每行 36 块，每块 48 像素。桌面版将图集单独构建为 WebP，单文件预览内嵌，匿名展馆不包含这份图集。


## v0.8.8 文字楼牌

名单外没有专用标识的沪深、北交所与港股楼宇，显示本地生成的短字样和完整数字代码，保留前导零。通常取中文名称头两个汉字，以“中国”开头的较长名称优先取后面的字。只有英文名称时，选取主要单词的首字母。美股和加密资产的短代码尽量完整展示。已有精选标识保留原有匹配要求。

这些字样和颜色仅方便在远处辨认。完整名称、类别和编号请查看资产详情。底板与字色由稳定编号决定，不随报价、排序和回放日期变化。WebGL 仍共用一张图集，轻量模式复用本地画布。

## 使用边界

这些品牌属于各自的权利人，展示标识不意味着认可、赞助或合作关系。图标库声明的许可范围与各品牌的权利相互独立。公开展示或分发前，请按具体使用场景核对各品牌的授权和指引，尤其是 [Apple](https://www.apple.com/legal/intellectual-property/guidelinesfor3rdparties.html)、[NVIDIA](https://www.nvidia.com/en-us/about-nvidia/legal-info/logo-brand-usage/) 和 [Microsoft](https://www.microsoft.com/en-us/legal/intellectualproperty/trademarks)。本项目没有取得这些厂商单独出具的商标授权。

如需移除随包品牌素材，将 `packages/city-engine/src/marks-vectors.ts` 中的 `markVectors` 以及 `stockMarks.ts` 中的 `stockMarks` 分别置空，另将 `sheet` 替换为尺寸相同的空白 WebP 后重新构建。仅删除映射不会删除原图中的像素。随包含第三方图形的构建一并保留本文件。

## 公司图形

23 个单色轮廓取自 [Simple Icons 16.41.0](https://www.npmjs.com/package/simple-icons/v/16.41.0) 的对应 SVG 路径，使用 24 × 24 视框。项目采用 CC0-1.0，具体图标仍须参照 [Simple Icons 声明](https://github.com/simple-icons/simple-icons/blob/16.41.0/DISCLAIMER.md)。下表名称链接至图标库列明的来源或相应品牌指引。上游未列出单独许可的条目不能据此视为已获品牌授权。

| 代码    | 名称及参考链接                                                                          | Simple Icons 文件名（省略 .svg） |
| ------- | --------------------------------------------------------------------------------------- | -------------------------------- |
| NVDA    | [NVIDIA](https://www.nvidia.com/en-us/about-nvidia/legal-info/logo-brand-usage/)        | nvidia                           |
| AAPL    | [Apple](https://www.apple.com/legal/intellectual-property/guidelinesfor3rdparties.html) | apple                            |
| META    | [Meta](https://www.facebook.com/brand/resources/meta/company-brand)                     | meta                             |
| NFLX    | [Netflix](https://brand.netflix.com/en/assets/logos)                                    | netflix                          |
| TSLA    | [Tesla](https://www.tesla.com/tesla-gallery)                                            | tesla                            |
| MCD     | [McDonald's](https://www.mcdonalds.com/gb/en-gb/newsroom.html)                          | mcdonalds                        |
| V       | [Visa](https://merchantsignageeu.visa.com/product.asp?dptID=696)                        | visa                             |
| BAC     | [Bank of America](https://www.bankofamerica.com)                                        | bankofamerica                    |
| GS      | [Goldman Sachs](https://design.gs.com/brand/goldman-sachs-logo)                         | goldmansachs                     |
| ABBV    | [Abbvie](https://www.abbvie.com)                                                        | abbvie                           |
| GE      | [General Electric](https://www.ge.com/brand/)                                           | generalelectric                  |
| CAT     | [Caterpillar](https://commons.wikimedia.org/wiki/File:Caterpillar_logo.svg)             | caterpillar                      |
| BA      | [Boeing](https://commons.wikimedia.org/wiki/File:Boeing_full_logo.svg)                  | boeing                           |
| UPS     | [UPS](https://www.ups.com)                                                              | ups                              |
| KO      | [Coca-Cola](https://commons.wikimedia.org/wiki/File:Coca-Cola_logo.svg)                 | cocacola                         |
| 1024.HK | [Kuaishou](https://www.kuaishou.com/official/material-lib)                              | kuaishou                         |
| 3690.HK | [Meituan](https://www.meituan.com/media)                                                | meituan                          |
| 9888.HK | [Baidu](https://www.baidu.com)                                                          | baidu                            |
| 1810.HK | [Xiaomi](https://www.mi.com/global)                                                     | xiaomi                           |
| 0992.HK | [Lenovo](https://news.lenovo.com/press-kits/)                                           | lenovo                           |
| 0005.HK | [HSBC](https://www.hsbc.com/terms-and-conditions)                                       | hsbc                             |
| 2020.HK | [Anta](https://www.anta.com)                                                            | anta                             |
| 0066.HK | [MTR](https://commons.wikimedia.org/wiki/File:MTR_%28logo_with_text%29.svg)             | mtr                              |

MSFT 采用 `microsoft-icon`，GOOGL 采用 `google-icon`（Google 用于辨认谷歌母公司旗下品牌）。这两个彩色图形取自 Gil Barbara 的 [SVG Logos](https://github.com/gilbarbara/logos)，通过 [@iconify-json/logos 1.2.21](https://www.npmjs.com/package/@iconify-json/logos/v/1.2.21) 获取，保留原始路径、填充色与宽高比。[SVG Logos 的许可](https://github.com/gilbarbara/logos/blob/master/LICENSE.txt) 为 CC0-1.0。另见 [Google 品牌指引](https://about.google/brand-resource-center/brand-elements/)。

## 币种图形

[Web3 Icons](https://github.com/0xa3k5/web3icons) 4.0.61，作者 0xa3k5，[MIT 许可](https://github.com/0xa3k5/web3icons/blob/main/LICENCE)。绘制只使用路径数据，统一加上圆形底板。导入时仅提取固定清单中的路径、填色及奇偶填充规则，无外部资源、脚本或独立 SVG 文件。

- [@iconify-json/token 1.2.45](https://www.npmjs.com/package/@iconify-json/token/v/1.2.45) 的单色图形包括 BTC、XRP、BNB、ADA、AVAX、SUI、AAVE、UNI、COMP、LTC、BCH、XLM、TRX、OP、POL、DOT、ATOM、LINK、GRT、PYTH、FIL、AR、STORJ、BAND、RENDER、FET、AKT、DOGE、USDT、USDC、DAI、PYUSD。上游键名为对应代码的小写形式，RENDER 对应 `rndr`。使用高对比度填充，AKT 的半透明层改成实色。
- [@iconify-json/token-branded 1.2.49](https://www.npmjs.com/package/@iconify-json/token-branded/v/1.2.49) 提供 ETH 和 SOL。ETH 保留多色填充，SOL 的三条渐变带改用三种实色，便于从远处辨认。
- ARB 采用 [@web3icons/core 4.0.61](https://www.npmjs.com/package/@web3icons/core/v/4.0.61) 中的 Arbitrum One 网络标识，保留 `networks/branded/arbitrum-one` 路径与颜色。

## 第三方许可原文

### Web3 Icons

```text
MIT License

Copyright (c) 2024 0xa3k5

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Simple Icons 与 SVG Logos

以下为 Simple Icons 随附的 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 文本。

```text
# CC0 1.0 Universal

## Statement of Purpose

The laws of most jurisdictions throughout the world automatically confer exclusive Copyright and Related Rights (defined below) upon the creator and subsequent owner(s) (each and all, an “owner”) of an original work of authorship and/or a database (each, a “Work”).

Certain owners wish to permanently relinquish those rights to a Work for the purpose of contributing to a commons of creative, cultural and scientific works (“Commons”) that the public can reliably and without fear of later claims of infringement build upon, modify, incorporate in other works, reuse and redistribute as freely as possible in any form whatsoever and for any purposes, including without limitation commercial purposes. These owners may contribute to the Commons to promote the ideal of a free culture and the further production of creative, cultural and scientific works, or to gain reputation or greater distribution for their Work in part through the use and efforts of others.

For these and/or other purposes and motivations, and without any expectation of additional consideration or compensation, the person associating CC0 with a Work (the “Affirmer”), to the extent that he or she is an owner of Copyright and Related Rights in the Work, voluntarily elects to apply CC0 to the Work and publicly distribute the Work under its terms, with knowledge of his or her Copyright and Related Rights in the Work and the meaning and intended legal effect of CC0 on those rights.

1. Copyright and Related Rights. A Work made available under CC0 may be protected by copyright and related or neighboring rights (“Copyright and Related Rights”). Copyright and Related Rights include, but are not limited to, the following:
    1. the right to reproduce, adapt, distribute, perform, display, communicate, and translate a Work;
    2. moral rights retained by the original author(s) and/or performer(s);
    3. publicity and privacy rights pertaining to a person’s image or likeness depicted in a Work;
    4. rights protecting against unfair competition in regards to a Work, subject to the limitations in paragraph 4(i), below;
    5. rights protecting the extraction, dissemination, use and reuse of data in a Work;
    6. database rights (such as those arising under Directive 96/9/EC of the European Parliament and of the Council of 11 March 1996 on the legal protection of databases, and under any national implementation thereof, including any amended or successor version of such directive); and
    7. other similar, equivalent or corresponding rights throughout the world based on applicable law or treaty, and any national implementations thereof.

2. Waiver. To the greatest extent permitted by, but not in contravention of, applicable law, Affirmer hereby overtly, fully, permanently, irrevocably and unconditionally waives, abandons, and surrenders all of Affirmer’s Copyright and Related Rights and associated claims and causes of action, whether now known or unknown (including existing as well as future claims and causes of action), in the Work (i) in all territories worldwide, (ii) for the maximum duration provided by applicable law or treaty (including future time extensions), (iii) in any current or future medium and for any number of copies, and (iv) for any purpose whatsoever, including without limitation commercial, advertising or promotional purposes (the “Waiver”). Affirmer makes the Waiver for the benefit of each member of the public at large and to the detriment of Affirmer’s heirs and successors, fully intending that such Waiver shall not be subject to revocation, rescission, cancellation, termination, or any other legal or equitable action to disrupt the quiet enjoyment of the Work by the public as contemplated by Affirmer’s express Statement of Purpose.

3. Public License Fallback. Should any part of the Waiver for any reason be judged legally invalid or ineffective under applicable law, then the Waiver shall be preserved to the maximum extent permitted taking into account Affirmer’s express Statement of Purpose. In addition, to the extent the Waiver is so judged Affirmer hereby grants to each affected person a royalty-free, non transferable, non sublicensable, non exclusive, irrevocable and unconditional license to exercise Affirmer’s Copyright and Related Rights in the Work (i) in all territories worldwide, (ii) for the maximum duration provided by applicable law or treaty (including future time extensions), (iii) in any current or future medium and for any number of copies, and (iv) for any purpose whatsoever, including without limitation commercial, advertising or promotional purposes (the “License”). The License shall be deemed effective as of the date CC0 was applied by Affirmer to the Work. Should any part of the License for any reason be judged legally invalid or ineffective under applicable law, such partial invalidity or ineffectiveness shall not invalidate the remainder of the License, and in such case Affirmer hereby affirms that he or she will not (i) exercise any of his or her remaining Copyright and Related Rights in the Work or (ii) assert any associated claims and causes of action with respect to the Work, in either case contrary to Affirmer’s express Statement of Purpose.

4. Limitations and Disclaimers.
    1. No trademark or patent rights held by Affirmer are waived, abandoned, surrendered, licensed or otherwise affected by this document.
    2. Affirmer offers the Work as-is and makes no representations or warranties of any kind concerning the Work, express, implied, statutory or otherwise, including without limitation warranties of title, merchantability, fitness for a particular purpose, non infringement, or the absence of latent or other defects, accuracy, or the present or absence of errors, whether or not discoverable, all to the greatest extent permissible under applicable law.
    3. Affirmer disclaims responsibility for clearing rights of other persons that may apply to the Work or any use thereof, including without limitation any person’s Copyright and Related Rights in the Work. Further, Affirmer disclaims responsibility for obtaining any necessary consents, permissions or other rights required for any use of the Work.
    4. Affirmer understands and acknowledges that Creative Commons is not a party to this document and has no duty or obligation with respect to this CC0 or use of the Work.

For more information, please see <https://creativecommons.org/publicdomain/zero/1.0>.
```
