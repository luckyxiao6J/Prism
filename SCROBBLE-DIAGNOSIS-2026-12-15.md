# 播放上报诊断与最小修复

2026 年 12 月 15 日，香港时间。此次未修改 UI。验证对象为源码构建，安装版未更新。

网易云原代码只在结束或单曲循环完整覆盖时调用上报，正常播放到 30 秒没有调用入口。原主进程使用旧 scrobble。现改为 timeupdate 中检查 currentTime 与实际 played 均达到 30 秒，再通过原锁和 IPC 发送一次。切歌沿用原重置逻辑。跳进度不会凭空增加 played。

NCBL 使用 Enhanced 4.36.1 的完整事件构建、分帧与加密工具。应用仅接管 HTTP 传输以保留完整 Cookie、PC 标识、Origin、Referer、桌面 UA 与原始上传回执。每次必须匹配 successfiles 中的真实文件名。上传接受与服务端计入分别记录。

当前播放模型没有保存真实歌单来源 ID。本次使用歌曲自身 ID 和 song 来源，已去除把专辑 ID 冒充来源的旧逻辑。未虚构歌单 ID。

实际复测仍为 Hong Kong (feat. 王菲季候风)，歌曲 ID 3456047164，原生 audio 连续播放 35.657067 秒。30 秒附近的原始日志如下。

```json
[
  [
    "[Scrobble] timeupdate",
    {
      "songId": 3456047164,
      "source": "netease",
      "currentTime": 29.137059,
      "stateTime": 29.137059,
      "heard": 29.137059,
      "hasScrobbled": false,
      "eligible": false,
      "sequence": 1
    }
  ],
  [
    "[Scrobble] timeupdate",
    {
      "songId": 3456047164,
      "source": "netease",
      "currentTime": 30.196684,
      "stateTime": 30.196684,
      "heard": 30.196684,
      "hasScrobbled": false,
      "eligible": true,
      "sequence": 1
    }
  ],
  [
    "[Scrobble] IPC invoke",
    {
      "songId": 3456047164,
      "time": 30,
      "sequence": 1
    }
  ],
  [
    "[Scrobble] IPC result",
    {
      "ok": true,
      "data": {
        "code": 200
      }
    }
  ],
  [
    "[Scrobble] timeupdate",
    {
      "songId": 3456047164,
      "source": "netease",
      "currentTime": 31.263206,
      "stateTime": 31.263206,
      "heard": 31.263206,
      "hasScrobbled": true,
      "eligible": false,
      "sequence": 1
    }
  ]
]
```

NCBL 上传的完整脱敏响应如下。

```json
[
  {
    "at": "2026-12-15T05:26:23.881Z",
    "main": [
      "[Netease] NCBL response",
      {
        "status": 200,
        "body": {
          "code": 200,
          "accepted": true,
          "verified": false,
          "details": {
            "plv": {
              "url": "https://clientlog3.music.163.com/api/clientlog/encrypt/upload?multiupload=true",
              "httpStatus": 200,
              "fileName": "op_54903_0_294583842",
              "body": {
                "code": 200,
                "data": {
                  "successfiles": [
                    "op_54903_0_294583842"
                  ],
                  "xinfo": null,
                  "rate": 10000,
                  "maxUploadCount": 5
                },
                "message": ""
              }
            },
            "pld": {
              "url": "https://clientlog3.music.163.com/api/clientlog/encrypt/upload?multiupload=true",
              "httpStatus": 200,
              "fileName": "op_97210_0_374632448",
              "body": {
                "code": 200,
                "data": {
                  "successfiles": [
                    "op_97210_0_374632448"
                  ],
                  "xinfo": null,
                  "rate": 10000,
                  "maxUploadCount": 5
                },
                "message": ""
              }
            }
          }
        }
      }
    ]
  }
]
```

三次服务端查询的匹配条目与计数如下。完整全部条目见 data/scrobble-threshold-verification.json，包含三个时间点的三个网易云查询 JSON、QQ 与酷狗查询 JSON。

```json
[
  {
    "label": "before",
    "at": "2026-12-15T05:25:49.282Z",
    "netease": [
      {
        "query": "/record/recent/song",
        "httpStatus": 200,
        "code": 200,
        "total": 300,
        "returned": 300,
        "hongKong": [],
        "teresa": []
      },
      {
        "query": "/user/record?type=0",
        "httpStatus": 200,
        "code": 200,
        "returned": 100,
        "hongKong": [],
        "teresa": []
      },
      {
        "query": "/user/record?type=1",
        "httpStatus": 200,
        "code": 200,
        "returned": 55,
        "hongKong": [],
        "teresa": []
      }
    ],
    "qq": {
      "httpStatus": 200,
      "body": {
        "code": 200,
        "type": "song",
        "items": [],
        "total": 0
      }
    },
    "kugou": {
      "httpStatus": 200,
      "body": {
        "status": 1,
        "error_code": 0,
        "data": {
          "userid": "[REDACTED]",
          "bp": "0:0|0:0:0",
          "bp_finished": "0:0",
          "has_more": 0,
          "id": "",
          "songs": []
        }
      }
    }
  },
  {
    "label": "after-35s",
    "at": "2026-12-15T05:26:28.871Z",
    "netease": [
      {
        "query": "/record/recent/song",
        "httpStatus": 200,
        "code": 200,
        "total": 300,
        "returned": 300,
        "hongKong": [
          {
            "resourceId": "3456047164",
            "playTime": 1797312383918,
            "resourceType": "SONG",
            "data": {
              "name": "Hong Kong (feat. 王菲季候风)",
              "mainTitle": "Hong Kong ",
              "additionalTitle": "(feat. 王菲季候风)",
              "id": 3456047164,
              "pst": 0,
              "t": 0,
              "ar": [
                {
                  "id": 185858,
                  "name": "The Weeknd",
                  "tns": [],
                  "alias": []
                }
              ],
              "alia": [],
              "pop": 100,
              "st": 0,
              "rt": "",
              "fee": 8,
              "v": 46,
              "crbt": null,
              "cf": "",
              "al": {
                "id": 407156985,
                "name": "Hong Kong (feat. 王菲季候风)",
                "picUrl": "http://p3.music.126.net/12-Tl1d-BT-_AwXMl7-MzQ==/109951174206326909.jpg",
                "tns": [],
                "pic_str": "109951174206326909",
                "pic": 109951174206326910
              },
              "dt": 216993,
              "h": {
                "br": 320000,
                "fid": 0,
                "size": 8682101,
                "vd": -54398,
                "sr": 44100
              },
              "m": {
                "br": 192000,
                "fid": 0,
                "size": 5209278,
                "vd": -51801,
                "sr": 44100
              },
              "l": {
                "br": 128000,
                "fid": 0,
                "size": 3472866,
                "vd": -50114,
                "sr": 44100
              },
              "sq": {
                "br": 943348,
                "fid": 0,
                "size": 25591532,
                "vd": -54394,
                "sr": 44100
              },
              "hr": {
                "br": 2793894,
                "fid": 0,
                "size": 75786090,
                "vd": -54350,
                "sr": 88200
              },
              "a": null,
              "cd": "01",
              "no": 1,
              "rtUrl": null,
              "ftype": 0,
              "rtUrls": [],
              "djId": 0,
              "copyright": 1,
              "s_id": 0,
              "mark": 17717010432,
              "originCoverType": 1,
              "originSongSimpleData": null,
              "tagPicList": null,
              "resourceState": true,
              "version": 12,
              "songJumpInfo": null,
              "entertainmentTags": null,
              "awardTags": null,
              "displayTags": null,
              "artistClassics": false,
              "markTags": [],
              "songFeature": null,
              "single": 0,
              "noCopyrightRcmd": null,
              "mst": 9,
              "cp": 7003,
              "rtype": 0,
              "rurl": null,
              "mv": 34817972,
              "publishTime": 1793376000000
            },
            "banned": false,
            "multiTerminalInfo": {
              "icon": "https://p6.music.126.net/obj/wonDlsKUwrLClGjCm8Kx/44266364630/cef0/cc7b/8a64/cdfe6c6231d20fb6666563450581183c.png",
              "os": "pc",
              "osText": "未知"
            }
          }
        ],
        "teresa": []
      },
      {
        "query": "/user/record?type=0",
        "httpStatus": 200,
        "code": 200,
        "returned": 100,
        "hongKong": [],
        "teresa": []
      },
      {
        "query": "/user/record?type=1",
        "httpStatus": 200,
        "code": 200,
        "returned": 56,
        "hongKong": [
          {
            "playCount": 1,
            "score": 33,
            "song": {
              "name": "Hong Kong (feat. 王菲季候风)",
              "mainTitle": "Hong Kong ",
              "additionalTitle": "(feat. 王菲季候风)",
              "id": 3456047164,
              "pst": 0,
              "t": 0,
              "ar": [
                {
                  "id": 185858,
                  "name": "The Weeknd",
                  "tns": [],
                  "alias": []
                }
              ],
              "alia": [],
              "pop": 100,
              "st": 0,
              "rt": "",
              "fee": 8,
              "v": 46,
              "crbt": null,
              "cf": "",
              "al": {
                "id": 407156985,
                "name": "Hong Kong (feat. 王菲季候风)",
                "picUrl": "http://p4.music.126.net/12-Tl1d-BT-_AwXMl7-MzQ==/109951174206326909.jpg",
                "tns": [],
                "pic_str": "109951174206326909",
                "pic": 109951174206326910
              },
              "dt": 216993,
              "h": {
                "br": 320000,
                "fid": 0,
                "size": 8682101,
                "vd": -54398,
                "sr": 44100
              },
              "m": {
                "br": 192000,
                "fid": 0,
                "size": 5209278,
                "vd": -51801,
                "sr": 44100
              },
              "l": {
                "br": 128000,
                "fid": 0,
                "size": 3472866,
                "vd": -50114,
                "sr": 44100
              },
              "sq": {
                "br": 943348,
                "fid": 0,
                "size": 25591532,
                "vd": -54394,
                "sr": 44100
              },
              "hr": {
                "br": 2793894,
                "fid": 0,
                "size": 75786090,
                "vd": -54350,
                "sr": 88200
              },
              "a": null,
              "cd": "01",
              "no": 1,
              "rtUrl": null,
              "ftype": 0,
              "rtUrls": [],
              "djId": 0,
              "copyright": 1,
              "s_id": 0,
              "mark": 17717010432,
              "originCoverType": 1,
              "originSongSimpleData": null,
              "tagPicList": null,
              "resourceState": true,
              "version": 12,
              "songJumpInfo": null,
              "entertainmentTags": null,
              "awardTags": null,
              "displayTags": null,
              "artistClassics": false,
              "markTags": [],
              "songFeature": null,
              "single": 0,
              "noCopyrightRcmd": null,
              "mst": 9,
              "cp": 7003,
              "mv": 34817972,
              "rtype": 0,
              "rurl": null,
              "publishTime": 1793376000000,
              "privilege": {
                "id": 3456047164,
                "fee": 8,
                "payed": 1,
                "st": 0,
                "pl": 999000,
                "dl": 999000,
                "sp": 7,
                "cp": 1,
                "subp": 1,
                "cs": false,
                "maxbr": 999000,
                "fl": 320000,
                "toast": false,
                "flag": 1560580,
                "preSell": false,
                "playMaxbr": 999000,
                "downloadMaxbr": 999000,
                "maxBrLevel": "jymaster",
                "playMaxBrLevel": "jymaster",
                "downloadMaxBrLevel": "jymaster",
                "plLevel": "jymaster",
                "dlLevel": "jymaster",
                "flLevel": "exhigh",
                "rscl": null,
                "freeTrialPrivilege": {
                  "resConsumable": false,
                  "userConsumable": false,
                  "listenType": null,
                  "cannotListenReason": null,
                  "playReason": null,
                  "freeLimitTagType": null
                },
                "rightSource": 0,
                "chargeInfoList": [
                  {
                    "rate": 128000,
                    "chargeUrl": null,
                    "chargeMessage": null,
                    "chargeType": 0
                  },
                  {
                    "rate": 192000,
                    "chargeUrl": null,
                    "chargeMessage": null,
                    "chargeType": 0
                  },
                  {
                    "rate": 320000,
                    "chargeUrl": null,
                    "chargeMessage": null,
                    "chargeType": 0
                  },
                  {
                    "rate": 999000,
                    "chargeUrl": null,
                    "chargeMessage": null,
                    "chargeType": 1
                  },
                  {
                    "rate": 1999000,
                    "chargeUrl": null,
                    "chargeMessage": null,
                    "chargeType": 1
                  }
                ],
                "code": 0,
                "message": null,
                "plLevels": null,
                "dlLevels": null,
                "ignoreCache": null,
                "bd": null
              }
            }
          }
        ],
        "teresa": []
      }
    ],
    "qq": {
      "httpStatus": 200,
      "body": {
        "code": 200,
        "type": "song",
        "items": [],
        "total": 0
      }
    },
    "kugou": {
      "httpStatus": 200,
      "body": {
        "status": 1,
        "error_code": 0,
        "data": {
          "userid": "[REDACTED]",
          "bp": "0:0|0:0:0",
          "bp_finished": "0:0",
          "has_more": 0,
          "id": "",
          "songs": []
        }
      }
    }
  },
  {
    "label": "after-15s-delay",
    "at": "2026-12-15T05:26:44.757Z",
    "netease": [
      {
        "query": "/record/recent/song",
        "httpStatus": 200,
        "code": 200,
        "total": 300,
        "returned": 300,
        "hongKong": [
          {
            "resourceId": "3456047164",
            "playTime": 1797312383918,
            "resourceType": "SONG",
            "data": {
              "name": "Hong Kong (feat. 王菲季候风)",
              "mainTitle": "Hong Kong ",
              "additionalTitle": "(feat. 王菲季候风)",
              "id": 3456047164,
              "pst": 0,
              "t": 0,
              "ar": [
                {
                  "id": 185858,
                  "name": "The Weeknd",
                  "tns": [],
                  "alias": []
                }
              ],
              "alia": [],
              "pop": 100,
              "st": 0,
              "rt": "",
              "fee": 8,
              "v": 46,
              "crbt": null,
              "cf": "",
              "al": {
                "id": 407156985,
                "name": "Hong Kong (feat. 王菲季候风)",
                "picUrl": "http://p3.music.126.net/12-Tl1d-BT-_AwXMl7-MzQ==/109951174206326909.jpg",
                "tns": [],
                "pic_str": "109951174206326909",
                "pic": 109951174206326910
              },
              "dt": 216993,
              "h": {
                "br": 320000,
                "fid": 0,
                "size": 8682101,
                "vd": -54398,
                "sr": 44100
              },
              "m": {
                "br": 192000,
                "fid": 0,
                "size": 5209278,
                "vd": -51801,
                "sr": 44100
              },
              "l": {
                "br": 128000,
                "fid": 0,
                "size": 3472866,
                "vd": -50114,
                "sr": 44100
              },
              "sq": {
                "br": 943348,
                "fid": 0,
                "size": 25591532,
                "vd": -54394,
                "sr": 44100
              },
              "hr": {
                "br": 2793894,
                "fid": 0,
                "size": 75786090,
                "vd": -54350,
                "sr": 88200
              },
              "a": null,
              "cd": "01",
              "no": 1,
              "rtUrl": null,
              "ftype": 0,
              "rtUrls": [],
              "djId": 0,
              "copyright": 1,
              "s_id": 0,
              "mark": 17717010432,
              "originCoverType": 1,
              "originSongSimpleData": null,
              "tagPicList": null,
              "resourceState": true,
              "version": 12,
              "songJumpInfo": null,
              "entertainmentTags": null,
              "awardTags": null,
              "displayTags": null,
              "artistClassics": false,
              "markTags": [],
              "songFeature": null,
              "single": 0,
              "noCopyrightRcmd": null,
              "mst": 9,
              "cp": 7003,
              "rtype": 0,
              "rurl": null,
              "mv": 34817972,
              "publishTime": 1793376000000
            },
            "banned": false,
            "multiTerminalInfo": {
              "icon": "https://p6.music.126.net/obj/wonDlsKUwrLClGjCm8Kx/44266364630/cef0/cc7b/8a64/cdfe6c6231d20fb6666563450581183c.png",
              "os": "pc",
              "osText": "未知"
            }
          }
        ],
        "teresa": []
      },
      {
        "query": "/user/record?type=0",
        "httpStatus": 200,
        "code": 200,
        "returned": 100,
        "hongKong": [],
        "teresa": []
      },
      {
        "query": "/user/record?type=1",
        "httpStatus": 200,
        "code": 200,
        "returned": 56,
        "hongKong": [
          {
            "playCount": 1,
            "score": 33,
            "song": {
              "name": "Hong Kong (feat. 王菲季候风)",
              "mainTitle": "Hong Kong ",
              "additionalTitle": "(feat. 王菲季候风)",
              "id": 3456047164,
              "pst": 0,
              "t": 0,
              "ar": [
                {
                  "id": 185858,
                  "name": "The Weeknd",
                  "tns": [],
                  "alias": []
                }
              ],
              "alia": [],
              "pop": 100,
              "st": 0,
              "rt": "",
              "fee": 8,
              "v": 46,
              "crbt": null,
              "cf": "",
              "al": {
                "id": 407156985,
                "name": "Hong Kong (feat. 王菲季候风)",
                "picUrl": "http://p4.music.126.net/12-Tl1d-BT-_AwXMl7-MzQ==/109951174206326909.jpg",
                "tns": [],
                "pic_str": "109951174206326909",
                "pic": 109951174206326910
              },
              "dt": 216993,
              "h": {
                "br": 320000,
                "fid": 0,
                "size": 8682101,
                "vd": -54398,
                "sr": 44100
              },
              "m": {
                "br": 192000,
                "fid": 0,
                "size": 5209278,
                "vd": -51801,
                "sr": 44100
              },
              "l": {
                "br": 128000,
                "fid": 0,
                "size": 3472866,
                "vd": -50114,
                "sr": 44100
              },
              "sq": {
                "br": 943348,
                "fid": 0,
                "size": 25591532,
                "vd": -54394,
                "sr": 44100
              },
              "hr": {
                "br": 2793894,
                "fid": 0,
                "size": 75786090,
                "vd": -54350,
                "sr": 88200
              },
              "a": null,
              "cd": "01",
              "no": 1,
              "rtUrl": null,
              "ftype": 0,
              "rtUrls": [],
              "djId": 0,
              "copyright": 1,
              "s_id": 0,
              "mark": 17717010432,
              "originCoverType": 1,
              "originSongSimpleData": null,
              "tagPicList": null,
              "resourceState": true,
              "version": 12,
              "songJumpInfo": null,
              "entertainmentTags": null,
              "awardTags": null,
              "displayTags": null,
              "artistClassics": false,
              "markTags": [],
              "songFeature": null,
              "single": 0,
              "noCopyrightRcmd": null,
              "rtype": 0,
              "rurl": null,
              "mst": 9,
              "cp": 7003,
              "mv": 34817972,
              "publishTime": 1793376000000,
              "privilege": {
                "id": 3456047164,
                "fee": 8,
                "payed": 1,
                "st": 0,
                "pl": 999000,
                "dl": 999000,
                "sp": 7,
                "cp": 1,
                "subp": 1,
                "cs": false,
                "maxbr": 999000,
                "fl": 320000,
                "toast": false,
                "flag": 1560580,
                "preSell": false,
                "playMaxbr": 999000,
                "downloadMaxbr": 999000,
                "maxBrLevel": "jymaster",
                "playMaxBrLevel": "jymaster",
                "downloadMaxBrLevel": "jymaster",
                "plLevel": "jymaster",
                "dlLevel": "jymaster",
                "flLevel": "exhigh",
                "rscl": null,
                "freeTrialPrivilege": {
                  "resConsumable": false,
                  "userConsumable": false,
                  "listenType": null,
                  "cannotListenReason": null,
                  "playReason": null,
                  "freeLimitTagType": null
                },
                "rightSource": 0,
                "chargeInfoList": [
                  {
                    "rate": 128000,
                    "chargeUrl": null,
                    "chargeMessage": null,
                    "chargeType": 0
                  },
                  {
                    "rate": 192000,
                    "chargeUrl": null,
                    "chargeMessage": null,
                    "chargeType": 0
                  },
                  {
                    "rate": 320000,
                    "chargeUrl": null,
                    "chargeMessage": null,
                    "chargeType": 0
                  },
                  {
                    "rate": 999000,
                    "chargeUrl": null,
                    "chargeMessage": null,
                    "chargeType": 1
                  },
                  {
                    "rate": 1999000,
                    "chargeUrl": null,
                    "chargeMessage": null,
                    "chargeType": 1
                  }
                ],
                "code": 0,
                "message": null,
                "plLevels": null,
                "dlLevels": null,
                "ignoreCache": null,
                "bd": null
              }
            }
          }
        ],
        "teresa": []
      }
    ],
    "qq": {
      "httpStatus": 200,
      "body": {
        "code": 200,
        "type": "song",
        "items": [],
        "total": 0
      }
    },
    "kugou": {
      "httpStatus": 200,
      "body": {
        "status": 1,
        "error_code": 0,
        "data": {
          "userid": "[REDACTED]",
          "bp": "0:0|0:0:0",
          "bp_finished": "0:0",
          "has_more": 0,
          "id": "",
          "songs": []
        }
      }
    }
  }
]
```

修复前已保存的查询快照中，两首测试歌曲均未出现。完整脱敏副本见 data/scrobble-records-before-fix.sanitized.json。此次修复后 Hong Kong 出现在最近播放与周榜，累计榜只返回前 100 条，未出现不能据此推断未统计。原邓丽君测试曲 1847408145 仍未出现在这些返回结果中。

QQ 与酷狗使用固定六首原失败歌曲复测。账号资料验证通过。QQ 使用原生 songmid，并补传已有 mediaMid 到 mediaId。补传后仍无地址。QQ 104003/subcode 1 没有足够证据唯一确定为鉴权失败、风控或版权，两个会员提示只是接口推测。酷狗使用普通版 pid 2，hash 和 mixsongid 正确，三首均 status 2、priv_status 0、fail_process pkg/buy，属于播放权益未满足的响应证据，不是未登录响应。未切换概念版，也未把试听当作完整播放。

固定歌曲的完整脱敏请求与响应如下。

```json
{
  "at": "2026-12-15T05:29:37.248Z",
  "mode": "standard",
  "platforms": {
    "qq": {
      "profileVerified": true,
      "tracks": [
        {
          "name": "Always Online",
          "id": 447257,
          "ref": {
            "platform": "qq",
            "trackId": "001N8e5Q4Gjxda",
            "mediaMid": "001gRiqC0dCS2q"
          },
          "result": {
            "url": null,
            "message": "平台未提供完整播放权限或播放地址"
          }
        },
        {
          "name": "红色高跟鞋",
          "id": 624649,
          "ref": {
            "platform": "qq",
            "trackId": "003IGhQO0JdnuC",
            "mediaMid": "0048DHuW1mB0uJ"
          },
          "result": {
            "url": null,
            "message": "平台未提供完整播放权限或播放地址"
          }
        },
        {
          "name": "玻璃",
          "id": 666124541,
          "ref": {
            "platform": "qq",
            "trackId": "001brxL63DYjSr",
            "mediaMid": "001brxL63DYjSr"
          },
          "result": {
            "url": null,
            "message": "平台未提供完整播放权限或播放地址"
          }
        }
      ]
    },
    "kugou": {
      "profileVerified": true,
      "tracks": [
        {
          "name": "桥边姑娘",
          "id": 939177626,
          "ref": {
            "platform": "kugou",
            "trackId": "3FB1ADD028C08F9DFFD1225E83E91238",
            "albumAudioId": "939177626",
            "mode": "standard"
          },
          "result": {
            "url": null,
            "message": "平台未提供完整播放权限或播放地址"
          }
        },
        {
          "name": "青花瓷",
          "id": 32218352,
          "ref": {
            "platform": "kugou",
            "trackId": "37A8F50A9EC3B267C3CC6BEC633D9C4A",
            "albumAudioId": "32218352",
            "mode": "standard"
          },
          "result": {
            "url": null,
            "message": "平台未提供完整播放权限或播放地址"
          }
        },
        {
          "name": "山风山风等等我",
          "id": 947301858,
          "ref": {
            "platform": "kugou",
            "trackId": "243ADFFB84B93B769FDE5531F1871592",
            "albumAudioId": "947301858",
            "mode": "standard"
          },
          "result": {
            "url": null,
            "message": "平台未提供完整播放权限或播放地址"
          }
        }
      ]
    }
  },
  "requests": [
    {
      "platform": "qq",
      "route": "/getMusicPlay?songmid=001N8e5Q4Gjxda&quality=128&mediaId=001gRiqC0dCS2q",
      "body": {
        "data": {
          "playUrl": {
            "001N8e5Q4Gjxda": {
              "url": "",
              "error": "暂无播放链接",
              "restriction": {
                "key": "url_unavailable",
                "evidence": "observed-response",
                "codes": {
                  "result": 104003,
                  "subcode": 1
                },
                "hint": {
                  "key": "playback.maybe-membership",
                  "message": "This song may need a VIP membership to play in full."
                }
              },
              "source": {
                "kind": "full",
                "protocol": "android-vkey",
                "cdn": "none"
              }
            }
          }
        }
      }
    },
    {
      "platform": "qq",
      "route": "/getMusicPlay?songmid=003IGhQO0JdnuC&quality=128&mediaId=0048DHuW1mB0uJ",
      "body": {
        "data": {
          "playUrl": {
            "003IGhQO0JdnuC": {
              "url": "",
              "error": "暂无播放链接",
              "restriction": {
                "key": "url_unavailable",
                "evidence": "observed-response",
                "codes": {
                  "result": 104003,
                  "subcode": 1
                },
                "hint": {
                  "key": "playback.reason-unconfirmed",
                  "message": "This song can't be played right now. The exact reason isn't confirmed yet."
                }
              },
              "source": {
                "kind": "full",
                "protocol": "android-vkey",
                "cdn": "none"
              }
            }
          }
        }
      }
    },
    {
      "platform": "qq",
      "route": "/getMusicPlay?songmid=001brxL63DYjSr&quality=128&mediaId=001brxL63DYjSr",
      "body": {
        "data": {
          "playUrl": {
            "001brxL63DYjSr": {
              "url": "",
              "error": "暂无播放链接",
              "restriction": {
                "key": "url_unavailable",
                "evidence": "observed-response",
                "codes": {
                  "result": 104003,
                  "subcode": 1
                },
                "hint": {
                  "key": "playback.maybe-membership",
                  "message": "This song may need a VIP membership to play in full."
                }
              },
              "source": {
                "kind": "full",
                "protocol": "android-vkey",
                "cdn": "none"
              }
            }
          }
        }
      }
    },
    {
      "platform": "kugou",
      "route": "https://gateway.kugou.com/v5/url",
      "ids": {
        "hash": "3FB1ADD028C08F9DFFD1225E83E91238",
        "mixsongid": "939177626"
      },
      "httpStatus": 200,
      "body": {
        "priv_status": 0,
        "auth_through": [],
        "fail_process": [
          "pkg",
          "buy"
        ],
        "hash_offset": {
          "start_byte": 0,
          "end_ms": 60000,
          "end_byte": 960123,
          "file_type": 0,
          "start_ms": 0,
          "offset_hash": "E97760CE956A72FC992D4A5578311BAF"
        },
        "trans_param": {
          "flags": [],
          "pay_block_tpl": 1,
          "cpy_map": "2",
          "provider": 5,
          "ogg_128_hash": "AD1A2D2640B4B8BFB08E69C8E47A7D5A",
          "classmap": {
            "attr0": 234881032
          },
          "is_original": 2,
          "union_cover": "http://imge.kugou.com/stdmusic/%7Bsize%7D/20260728/20260728104112888299.jpg",
          "language": "国语",
          "hash_multitrack": "BC6097356C8306028D912927DF735B0E",
          "cpy_attr0": 41958528,
          "ipmap": {
            "attr0": 33554432,
            "bits": "10000002000000"
          },
          "ogg_320_hash": "970747E2C0C4516C694317530DCDEEF1",
          "qualitymap": {
            "bits": "28fffc0db411fefebf10e474",
            "attr0": 1058071668,
            "attr1": 1747189245
          },
          "ogg_128_filesize": 2058045,
          "ogg_320_filesize": 7095299
        },
        "status": 2,
        "tracker_through": {
          "identity_block": 0,
          "cpy_grade": 5,
          "musicpack_advance": 1,
          "all_quality_free": 0,
          "cpy_level": 1
        }
      }
    },
    {
      "platform": "kugou",
      "route": "https://gateway.kugou.com/v5/url",
      "ids": {
        "hash": "37A8F50A9EC3B267C3CC6BEC633D9C4A",
        "mixsongid": "32218352"
      },
      "httpStatus": 200,
      "body": {
        "priv_status": 0,
        "auth_through": [],
        "fail_process": [
          "pkg",
          "buy"
        ],
        "hash_offset": {
          "start_byte": 0,
          "end_ms": 60000,
          "end_byte": 960117,
          "file_type": 0,
          "start_ms": 0,
          "offset_hash": "1D7E04573B8A2FDF51122C3DC0B4A8FB"
        },
        "trans_param": {
          "flags": [],
          "cpy_map": "2",
          "pay_block_tpl": 1,
          "ogg_128_hash": "0B60A243C1F821719E955AE06492C8C8",
          "classmap": {
            "attr0": 234881032
          },
          "is_original": 1,
          "union_cover": "http://imge.kugou.com/stdmusic/%7Bsize%7D/20220705/20220705143006989099.jpg",
          "language": "国语",
          "hash_multitrack": "BA5F9E0B63B9AF4A76B4DA8E0703B280",
          "cpy_attr0": 58727552,
          "ipmap": {
            "attr0": 2200197664768,
            "bits": "10020046001000"
          },
          "ogg_320_hash": "CFD06B52F79DE9B197830B07722E35ED",
          "qualitymap": {
            "bits": "2800000db411ffffff3fc075",
            "attr0": 2134884469,
            "attr1": 1747189759
          },
          "ogg_128_filesize": 2700910,
          "ogg_320_filesize": 9522900
        },
        "status": 2,
        "tracker_through": {
          "identity_block": 0,
          "cpy_grade": 6,
          "musicpack_advance": 1,
          "all_quality_free": 0,
          "cpy_level": 1
        }
      }
    },
    {
      "platform": "kugou",
      "route": "https://gateway.kugou.com/v5/url",
      "ids": {
        "hash": "243ADFFB84B93B769FDE5531F1871592",
        "mixsongid": "947301858"
      },
      "httpStatus": 200,
      "body": {
        "priv_status": 0,
        "auth_through": [],
        "fail_process": [
          "pkg",
          "buy"
        ],
        "hash_offset": {
          "start_byte": 0,
          "end_ms": 60000,
          "end_byte": 960131,
          "file_type": 0,
          "start_ms": 0,
          "offset_hash": "C1152A4E429172A0B37BE375BBD12762"
        },
        "trans_param": {
          "flags": [],
          "pay_block_tpl": 1,
          "cpy_map": "2",
          "provider": 5,
          "ogg_128_hash": "1B5C1F717D413C56654273FDCF20BAC2",
          "classmap": {
            "attr0": 234881032
          },
          "is_original": 2,
          "union_cover": "http://imge.kugou.com/stdmusic/%7Bsize%7D/20260812/20260812161941748454.jpg",
          "language": "国语",
          "hash_multitrack": "032C0BB8041FC6C47D6A4C97B104716E",
          "cpy_attr0": 58727552,
          "ipmap": {
            "attr0": 154652381184,
            "bits": "10002402001000"
          },
          "ogg_320_hash": "D44BC5A592409CE54D1079CED675EE29",
          "qualitymap": {
            "bits": "28fffc0db411fefebf3be474",
            "attr0": 1060889716,
            "attr1": 1747189245
          },
          "ogg_128_filesize": 2429221,
          "ogg_320_filesize": 8504525
        },
        "status": 2,
        "tracker_through": {
          "identity_block": 0,
          "cpy_grade": 5,
          "musicpack_advance": 1,
          "all_quality_free": 0,
          "cpy_level": 1
        }
      }
    }
  ],
  "transportEvidence": [
    {
      "label": "[Playback] QQ response",
      "url": "https://prism.local/getMusicPlay?songmid=001N8e5Q4Gjxda&quality=128&mediaId=001gRiqC0dCS2q",
      "httpStatus": 200,
      "body": {
        "data": {
          "playUrl": {
            "001N8e5Q4Gjxda": {
              "url": "",
              "error": "暂无播放链接",
              "restriction": {
                "key": "url_unavailable",
                "evidence": "observed-response",
                "codes": {
                  "result": 104003,
                  "subcode": 1
                },
                "hint": {
                  "key": "playback.maybe-membership",
                  "message": "This song may need a VIP membership to play in full."
                }
              },
              "source": {
                "kind": "full",
                "protocol": "android-vkey",
                "cdn": "none"
              }
            }
          }
        }
      }
    },
    {
      "label": "[Playback] QQ response",
      "url": "https://prism.local/getMusicPlay?songmid=003IGhQO0JdnuC&quality=128&mediaId=0048DHuW1mB0uJ",
      "httpStatus": 200,
      "body": {
        "data": {
          "playUrl": {
            "003IGhQO0JdnuC": {
              "url": "",
              "error": "暂无播放链接",
              "restriction": {
                "key": "url_unavailable",
                "evidence": "observed-response",
                "codes": {
                  "result": 104003,
                  "subcode": 1
                },
                "hint": {
                  "key": "playback.reason-unconfirmed",
                  "message": "This song can't be played right now. The exact reason isn't confirmed yet."
                }
              },
              "source": {
                "kind": "full",
                "protocol": "android-vkey",
                "cdn": "none"
              }
            }
          }
        }
      }
    },
    {
      "label": "[Playback] QQ response",
      "url": "https://prism.local/getMusicPlay?songmid=001brxL63DYjSr&quality=128&mediaId=001brxL63DYjSr",
      "httpStatus": 200,
      "body": {
        "data": {
          "playUrl": {
            "001brxL63DYjSr": {
              "url": "",
              "error": "暂无播放链接",
              "restriction": {
                "key": "url_unavailable",
                "evidence": "observed-response",
                "codes": {
                  "result": 104003,
                  "subcode": 1
                },
                "hint": {
                  "key": "playback.maybe-membership",
                  "message": "This song may need a VIP membership to play in full."
                }
              },
              "source": {
                "kind": "full",
                "protocol": "android-vkey",
                "cdn": "none"
              }
            }
          }
        }
      }
    },
    {
      "label": "[Playback] Kugou response",
      "url": "https://gateway.kugou.com/v5/url",
      "mode": "standard",
      "hash": "3FB1ADD028C08F9DFFD1225E83E91238",
      "mixsongid": "939177626",
      "httpStatus": 200,
      "body": {
        "priv_status": 0,
        "auth_through": [],
        "fail_process": [
          "pkg",
          "buy"
        ],
        "hash_offset": {
          "start_byte": 0,
          "end_ms": 60000,
          "end_byte": 960123,
          "file_type": 0,
          "start_ms": 0,
          "offset_hash": "E97760CE956A72FC992D4A5578311BAF"
        },
        "trans_param": {
          "flags": [],
          "pay_block_tpl": 1,
          "cpy_map": "2",
          "provider": 5,
          "ogg_128_hash": "AD1A2D2640B4B8BFB08E69C8E47A7D5A",
          "classmap": {
            "attr0": 234881032
          },
          "is_original": 2,
          "union_cover": "http://imge.kugou.com/stdmusic/%7Bsize%7D/20260728/20260728104112888299.jpg",
          "language": "国语",
          "hash_multitrack": "BC6097356C8306028D912927DF735B0E",
          "cpy_attr0": 41958528,
          "ipmap": {
            "attr0": 33554432,
            "bits": "10000002000000"
          },
          "ogg_320_hash": "970747E2C0C4516C694317530DCDEEF1",
          "qualitymap": {
            "bits": "28fffc0db411fefebf10e474",
            "attr0": 1058071668,
            "attr1": 1747189245
          },
          "ogg_128_filesize": 2058045,
          "ogg_320_filesize": 7095299
        },
        "status": 2,
        "tracker_through": {
          "identity_block": 0,
          "cpy_grade": 5,
          "musicpack_advance": 1,
          "all_quality_free": 0,
          "cpy_level": 1
        }
      }
    },
    {
      "label": "[Playback] Kugou response",
      "url": "https://gateway.kugou.com/v5/url",
      "mode": "standard",
      "hash": "37A8F50A9EC3B267C3CC6BEC633D9C4A",
      "mixsongid": "32218352",
      "httpStatus": 200,
      "body": {
        "priv_status": 0,
        "auth_through": [],
        "fail_process": [
          "pkg",
          "buy"
        ],
        "hash_offset": {
          "start_byte": 0,
          "end_ms": 60000,
          "end_byte": 960117,
          "file_type": 0,
          "start_ms": 0,
          "offset_hash": "1D7E04573B8A2FDF51122C3DC0B4A8FB"
        },
        "trans_param": {
          "flags": [],
          "cpy_map": "2",
          "pay_block_tpl": 1,
          "ogg_128_hash": "0B60A243C1F821719E955AE06492C8C8",
          "classmap": {
            "attr0": 234881032
          },
          "is_original": 1,
          "union_cover": "http://imge.kugou.com/stdmusic/%7Bsize%7D/20220705/20220705143006989099.jpg",
          "language": "国语",
          "hash_multitrack": "BA5F9E0B63B9AF4A76B4DA8E0703B280",
          "cpy_attr0": 58727552,
          "ipmap": {
            "attr0": 2200197664768,
            "bits": "10020046001000"
          },
          "ogg_320_hash": "CFD06B52F79DE9B197830B07722E35ED",
          "qualitymap": {
            "bits": "2800000db411ffffff3fc075",
            "attr0": 2134884469,
            "attr1": 1747189759
          },
          "ogg_128_filesize": 2700910,
          "ogg_320_filesize": 9522900
        },
        "status": 2,
        "tracker_through": {
          "identity_block": 0,
          "cpy_grade": 6,
          "musicpack_advance": 1,
          "all_quality_free": 0,
          "cpy_level": 1
        }
      }
    },
    {
      "label": "[Playback] Kugou response",
      "url": "https://gateway.kugou.com/v5/url",
      "mode": "standard",
      "hash": "243ADFFB84B93B769FDE5531F1871592",
      "mixsongid": "947301858",
      "httpStatus": 200,
      "body": {
        "priv_status": 0,
        "auth_through": [],
        "fail_process": [
          "pkg",
          "buy"
        ],
        "hash_offset": {
          "start_byte": 0,
          "end_ms": 60000,
          "end_byte": 960131,
          "file_type": 0,
          "start_ms": 0,
          "offset_hash": "C1152A4E429172A0B37BE375BBD12762"
        },
        "trans_param": {
          "flags": [],
          "pay_block_tpl": 1,
          "cpy_map": "2",
          "provider": 5,
          "ogg_128_hash": "1B5C1F717D413C56654273FDCF20BAC2",
          "classmap": {
            "attr0": 234881032
          },
          "is_original": 2,
          "union_cover": "http://imge.kugou.com/stdmusic/%7Bsize%7D/20260812/20260812161941748454.jpg",
          "language": "国语",
          "hash_multitrack": "032C0BB8041FC6C47D6A4C97B104716E",
          "cpy_attr0": 58727552,
          "ipmap": {
            "attr0": 154652381184,
            "bits": "10002402001000"
          },
          "ogg_320_hash": "D44BC5A592409CE54D1079CED675EE29",
          "qualitymap": {
            "bits": "28fffc0db411fefebf3be474",
            "attr0": 1060889716,
            "attr1": 1747189245
          },
          "ogg_128_filesize": 2429221,
          "ogg_320_filesize": 8504525
        },
        "status": 2,
        "tracker_through": {
          "identity_block": 0,
          "cpy_grade": 5,
          "musicpack_advance": 1,
          "all_quality_free": 0,
          "cpy_level": 1
        }
      }
    }
  ]
}
```

QQ 与酷狗均未拿到完整 URL，未完成超过 35 秒播放，上报验收不通过。应用目前没有接通它们的真实上报函数，不能把登录或空历史返回当作上报成功。

类型检查与构建通过。160 项测试中 158 项通过，2 项既有 CSS 性能约束失败，位置为 glass-panel.css 的提示关闭按钮 hover 背景和 player-fold.css 的卡包按钮 color/background transition。此轮未修改这些 UI 文件，未放宽测试。
