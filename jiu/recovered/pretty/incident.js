__d(function(g, r, _i, a, m, _e, _d) {
  "use strict";

  function e(e) {
    return e && e.__esModule ? e : {
      default: e
    }
  }
  Object.defineProperty(_e, '__esModule', {
    value: !0
  }), Object.defineProperty(_e, "default", {
    enumerable: !0,
    get: function() {
      return z
    }
  });
  var t = r(_d[0]),
    l = e(r(_d[1])),
    s = e(r(_d[2])),
    o = e(r(_d[3])),
    n = e(r(_d[4])),
    i = e(r(_d[5])),
    c = e(r(_d[6])),
    d = e(r(_d[7])),
    f = e(r(_d[8])),
    u = r(_d[9]),
    h = r(_d[10]),
    p = r(_d[11]),
    x = r(_d[12]),
    y = r(_d[13]),
    j = r(_d[14]),
    b = r(_d[15]),
    S = r(_d[16]);
  const T = {
      created: ['\u547c\u6551\u5df2\u53d1\u51fa', 'call'],
      alerted: ['\u5df2\u901a\u77e5\u9644\u8fd1\u6551\u62a4\u5458', 'people'],
      escalated: ['\u6269\u5927\u901a\u77e5\u8303\u56f4\u81f3 500 \u7c73', 'radio'],
      dispatched: ['\u6025\u6551\u529b\u91cf\u5df2\u6d3e\u51fa', 'car'],
      accepted: ['\u6551\u62a4\u5458\u5df2\u63a5\u5355', 'checkmark-circle'],
      arrived: ['\u6551\u63f4\u4eba\u5458\u5df2\u5230\u8fbe', 'location'],
      call: ['\u53d1\u8d77\u8bed\u97f3\u901a\u8bdd', 'call'],
      closed: ['\u4e8b\u4ef6\u5df2\u5b8c\u6210', 'flag'],
      cancelled: ['\u547c\u6551\u5df2\u53d6\u6d88', 'close-circle']
    },
    w = [{
      key: 'created',
      label: '\u547c\u6551'
    }, {
      key: 'dispatched',
      label: '\u54cd\u5e94'
    }, {
      key: 'arrived',
      label: '\u5230\u8fbe'
    }, {
      key: 'closed',
      label: '\u5b8c\u6210'
    }];

  function z() {
    const {
      id: e,
      fresh: c
    } = (0, p.useLocalSearchParams)(), z = (0, p.useRouter)(), [C, v] = (0, t.useState)(null), [k, R] = (0, t.useState)(''), [W, B] = (0, t.useState)(!1), [P, A] = (0, t.useState)(null), L = (0, t.useCallback)(async () => {
      try {
        const t = await (0, y.api)(`/incidents/${e}`);
        v(t), R('')
      } catch (e) {
        R(e?.message || '\u4e8b\u4ef6\u52a0\u8f7d\u5931\u8d25')
      }
    }, [e]);
    (0, t.useEffect)(() => {
      L();
      const e = setInterval(() => {
        v(e => (e && ['closed', 'cancelled'].includes(e.status) || L(), e))
      }, 4e3);
      return () => clearInterval(e)
    }, [L]);
    const D = async t => {
      A(null);
      try {
        const l = await (0, y.api)(`/incidents/${e}/call`, {
          method: 'POST',
          body: {
            toUserId: t.userId,
            purpose: 'voice'
          }
        });
        o.default.openURL(l.telUrl).catch(() => {})
      } catch (e) {
        s.default.alert('\u547c\u53eb\u5931\u8d25', e?.message || '')
      }
    };
    if (!C) return (0, S.jsxs)(x.Screen, {
      children: [(0, S.jsx)(x.TopBar, {
        title: "\u547c\u6551\u8be6\u60c5"
      }), k ? (0, S.jsx)(d.default, {
        style: {
          color: b.colors.primary,
          textAlign: 'center',
          marginTop: 60
        },
        children: k
      }) : (0, S.jsx)(l.default, {
        color: b.colors.primary,
        style: {
          marginTop: 60
        }
      })]
    });
    const $ = ['closed', 'cancelled'].includes(C.status),
      M = 'closed' === (V = C.status) ? 3 : 'arrived' === V ? 2 : ['dispatched', 'enroute', 'accepted', 'alerting', 'alerted'].includes(V) ? 1 : 0;
    var V;
    const F = C.dispatch?.etaMinutes;
    return (0, S.jsxs)(x.Screen, {
      children: [(0, S.jsx)(x.TopBar, {
        title: "\u547c\u6551\u8be6\u60c5",
        subtitle: C.publicNo,
        right: (0, S.jsx)(x.Badge, {
          text: C.statusLabel || C.status,
          tone: (0, j.statusTone)(C.status)
        })
      }), '1' === c && !$ && (0, S.jsxs)(f.default, {
        style: I.success,
        children: [(0, S.jsx)(u.Ionicons, {
          name: "checkmark-circle",
          size: 18,
          color: b.colors.green
        }), (0, S.jsx)(d.default, {
          style: {
            color: '#15803D',
            fontSize: 12.5,
            fontWeight: '700',
            flex: 1
          },
          children: "\u547c\u6551\u5df2\u53d1\u51fa\uff0c\u8bf7\u4fdd\u6301\u7535\u8bdd\u7545\u901a\uff0c\u6551\u63f4\u529b\u91cf\u6b63\u5728\u54cd\u5e94"
        })]
      }), (0, S.jsxs)(h.LinearGradient, {
        colors: $ ? ['#0F766E', '#115E59'] : ['#C8102E', '#960A22'],
        start: {
          x: 0,
          y: 0
        },
        end: {
          x: 1,
          y: 1
        },
        style: I.hero,
        children: [(0, S.jsxs)(f.default, {
          style: {
            flex: 1
          },
          children: [(0, S.jsx)(d.default, {
            style: I.heroLabel,
            children: C.statusLabel || '\u547c\u6551\u5904\u7406\u4e2d'
          }), (0, S.jsx)(d.default, {
            style: I.heroNumber,
            children: C.publicNo
          }), (0, S.jsxs)(d.default, {
            style: I.heroPlace,
            children: [(0, S.jsx)(u.Ionicons, {
              name: "location",
              size: 11,
              color: "rgba(255,255,255,0.8)"
            }), " ", C.place]
          })]
        }), (0, S.jsx)(f.default, {
          style: I.etaBox,
          children: null == F || $ ? (0, S.jsxs)(S.Fragment, {
            children: [(0, S.jsx)(d.default, {
              style: I.etaValue,
              children: C.durationMinutes
            }), (0, S.jsx)(d.default, {
              style: I.etaLabel,
              children: "\u5df2\u6301\u7eed\u5206\u949f"
            })]
          }) : (0, S.jsxs)(S.Fragment, {
            children: [(0, S.jsx)(d.default, {
              style: I.etaValue,
              children: F
            }), (0, S.jsx)(d.default, {
              style: I.etaLabel,
              children: "\u9884\u8ba1\u5206\u949f"
            })]
          })
        })]
      }), (0, S.jsxs)(x.Card, {
        style: {
          marginTop: 14
        },
        children: [(0, S.jsx)(f.default, {
          style: I.stepper,
          children: w.map((e, t) => {
            const l = t <= M;
            return (0, S.jsxs)(f.default, {
              style: {
                flex: 1,
                alignItems: 'center'
              },
              children: [(0, S.jsxs)(f.default, {
                style: {
                  flexDirection: 'row',
                  alignItems: 'center',
                  width: '100%'
                },
                children: [(0, S.jsx)(f.default, {
                  style: {
                    flex: 1,
                    height: 3,
                    backgroundColor: 0 === t ? 'transparent' : t <= M ? b.colors.primary : b.colors.line
                  }
                }), (0, S.jsx)(f.default, {
                  style: [I.stepDot, l && {
                    backgroundColor: b.colors.primary,
                    borderColor: b.colors.primary
                  }],
                  children: l ? (0, S.jsx)(u.Ionicons, {
                    name: "checkmark",
                    size: 11,
                    color: "#fff"
                  }) : (0, S.jsx)(f.default, {
                    style: {
                      width: 5,
                      height: 5,
                      borderRadius: 3,
                      backgroundColor: b.colors.lineStrong
                    }
                  })
                }), (0, S.jsx)(f.default, {
                  style: {
                    flex: 1,
                    height: 3,
                    backgroundColor: t === w.length - 1 ? 'transparent' : t < M ? b.colors.primary : b.colors.line
                  }
                })]
              }), (0, S.jsx)(d.default, {
                style: [I.stepLabel, l && {
                  color: b.colors.primary,
                  fontWeight: '800'
                }],
                children: e.label
              })]
            }, e.key)
          })
        }), (0, S.jsxs)(d.default, {
          style: {
            textAlign: 'center',
            color: b.colors.faint,
            fontSize: 10.5,
            marginTop: 10
          },
          children: ["\u53d1\u8d77\u4e8e ", (0, j.dateTime)(C.createdAt), $ ? ` \xb7 \u7528\u65f6 ${C.durationMinutes} \u5206\u949f` : ' \xb7 \u9875\u9762\u6bcf 4 \u79d2\u81ea\u52a8\u66f4\u65b0']
        })]
      }), !$ && (0, S.jsxs)(f.default, {
        style: I.actionRow,
        children: [(0, S.jsx)(x.Btn, {
          label: "\u62e8\u6253 120",
          icon: "call",
          onPress: () => o.default.openURL('tel:120').catch(() => {}),
          style: {
            flex: 1
          }
        }), (0, S.jsx)(x.Btn, {
          label: "\u8054\u7cfb\u6551\u63f4",
          icon: "people",
          variant: "teal",
          onPress: async () => {
            try {
              const t = await (0, y.api)(`/incidents/${e}/call-targets`);
              if (!t.items?.length) return void s.default.alert('\u6682\u65e0\u6551\u63f4\u53f7\u7801', '\u53ef\u5148\u62e8\u6253 120 \u6025\u6551\u7535\u8bdd');
              A(t.items)
            } catch (e) {
              s.default.alert('\u83b7\u53d6\u5931\u8d25', e?.message || '')
            }
          },
          style: {
            flex: 1
          }
        })]
      }), C.dispatch ? (0, S.jsxs)(x.Card, {
        style: {
          marginTop: 14
        },
        children: [(0, S.jsxs)(f.default, {
          style: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 11
          },
          children: [(0, S.jsx)(f.default, {
            style: I.carIcon,
            children: (0, S.jsx)(u.Ionicons, {
              name: "car-sport",
              size: 24,
              color: b.colors.primary
            })
          }), (0, S.jsxs)(f.default, {
            style: {
              flex: 1
            },
            children: [(0, S.jsx)(x.AppText, {
              style: {
                fontSize: 15,
                fontWeight: '900'
              },
              children: C.dispatch.vehicle?.name || '\u6025\u6551\u8f66\u8f86'
            }), (0, S.jsxs)(x.AppText, {
              style: {
                fontSize: 11,
                color: b.colors.sub,
                marginTop: 4
              },
              children: ["\u72b6\u6001\uff1a", 'arrived' === C.dispatch.status ? '\u5df2\u5230\u8fbe' : '\u8d76\u5f80\u73b0\u573a', C.dispatch.volunteer ? ` \xb7 \u6551\u62a4\u5458 ${C.dispatch.volunteer.name}` : '']
            })]
          }), null != C.dispatch.vehicle?.battery && (0, S.jsx)(x.Badge, {
            text: `\u7535\u91cf ${C.dispatch.vehicle.battery}%`,
            tone: "teal"
          })]
        }), !!C.dispatch.vehicle?.supplies && (0, S.jsx)(f.default, {
          style: I.supplyRow,
          children: Object.entries(C.dispatch.vehicle.supplies).slice(0, 4).map(([e, t]) => (0, S.jsxs)(f.default, {
            style: I.supply,
            children: [(0, S.jsx)(d.default, {
              style: {
                fontSize: 10,
                color: b.colors.sub
              },
              children: e
            }), (0, S.jsx)(d.default, {
              style: {
                fontSize: 11.5,
                fontWeight: '800',
                marginTop: 2
              },
              children: String(t)
            })]
          }, e))
        })]
      }) : $ ? null : (0, S.jsxs)(x.Card, {
        style: {
          marginTop: 14,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10
        },
        children: [(0, S.jsx)(l.default, {
          color: b.colors.primary,
          size: "small"
        }), (0, S.jsx)(x.AppText, {
          style: {
            flex: 1,
            fontSize: 12.5,
            color: b.colors.sub,
            lineHeight: 19
          },
          children: "\u6b63\u5728\u5411\u9644\u8fd1\u6551\u62a4\u5458\u4e0e\u8f66\u8f86\u6269\u5927\u901a\u77e5\u8303\u56f4\uff0c\u8bf7\u4fdd\u6301\u7535\u8bdd\u7545\u901a\u3002"
        })]
      }), (0, S.jsx)(d.default, {
        style: I.sectionTitle,
        children: "\u4e8b\u4ef6\u8fdb\u5c55"
      }), (0, S.jsxs)(x.Card, {
        style: {
          paddingVertical: 6
        },
        children: [C.timeline.slice().reverse().map((e, t) => {
          const [l, s] = T[e.type] || ['\u4e8b\u4ef6\u66f4\u65b0', 'ellipse'];
          return (0, S.jsxs)(f.default, {
            style: I.tlRow,
            children: [(0, S.jsx)(f.default, {
              style: I.tlIcon,
              children: (0, S.jsx)(u.Ionicons, {
                name: s,
                size: 15,
                color: b.colors.primary
              })
            }), (0, S.jsxs)(f.default, {
              style: {
                flex: 1
              },
              children: [(0, S.jsx)(x.AppText, {
                style: {
                  fontSize: 13,
                  fontWeight: 0 === t ? '800' : '600'
                },
                children: l
              }), 'dispatched' === e.type && e.payload?.vehicle && (0, S.jsxs)(x.AppText, {
                style: {
                  fontSize: 10.5,
                  color: b.colors.faint,
                  marginTop: 2
                },
                children: [e.payload.vehicle, e.payload.eta ? ` \xb7 \u9884\u8ba1 ${e.payload.eta} \u5206\u949f` : '']
              })]
            }), (0, S.jsx)(d.default, {
              style: {
                fontSize: 10,
                color: b.colors.faint
              },
              children: (0, j.dateTime)(e.at)
            })]
          }, `${e.seq}-${e.type}`)
        }), C.responses.length > 0 && (0, S.jsxs)(f.default, {
          style: I.tlRow,
          children: [(0, S.jsx)(f.default, {
            style: I.tlIcon,
            children: (0, S.jsx)(u.Ionicons, {
              name: "people",
              size: 15,
              color: b.colors.teal
            })
          }), (0, S.jsx)(f.default, {
            style: {
              flex: 1
            },
            children: (0, S.jsxs)(x.AppText, {
              style: {
                fontSize: 13,
                fontWeight: '600'
              },
              children: [C.responses.length, " \u540d\u6551\u62a4\u5458\u54cd\u5e94"]
            })
          })]
        })]
      }), (0, S.jsx)(d.default, {
        style: I.sectionTitle,
        children: "\u8054\u7cfb\u4eba"
      }), (0, S.jsx)(x.Card, {
        children: (0, S.jsxs)(f.default, {
          style: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12
          },
          children: [(0, S.jsx)(f.default, {
            style: I.avatar,
            children: (0, S.jsx)(d.default, {
              style: {
                color: '#fff',
                fontWeight: '900',
                fontSize: 16
              },
              children: (C.contact.name || '\xb7').slice(0, 1)
            })
          }), (0, S.jsxs)(f.default, {
            style: {
              flex: 1
            },
            children: [(0, S.jsx)(x.AppText, {
              style: {
                fontSize: 14,
                fontWeight: '800'
              },
              children: C.contact.name || '\u547c\u6551\u8054\u7cfb\u4eba'
            }), (0, S.jsx)(x.AppText, {
              style: {
                fontSize: 11,
                color: b.colors.faint,
                marginTop: 3
              },
              children: C.contact.phone || '\u672a\u586b\u5199\u7535\u8bdd'
            })]
          }), !!C.contact.phone && (0, S.jsx)(i.default, {
            onPress: () => o.default.openURL(`tel:${C.contact.phone}`).catch(() => {}),
            style: I.callBtn,
            children: (0, S.jsx)(u.Ionicons, {
              name: "call",
              size: 16,
              color: b.colors.teal
            })
          })]
        })
      }), !$ && (0, S.jsx)(x.Btn, {
        label: W ? '\u5904\u7406\u4e2d\u2026' : '\u53d6\u6d88\u672c\u6b21\u547c\u6551',
        variant: "danger",
        onPress: () => {
          s.default.alert('\u53d6\u6d88\u547c\u6551', '\u786e\u5b9a\u53d6\u6d88\u672c\u6b21\u547c\u6551\uff1f\u5982\u60c5\u51b5\u7d27\u6025\u8bf7\u76f4\u63a5\u62e8\u6253 120\u3002', [{
            text: '\u4e0d\u53d6\u6d88',
            style: 'cancel'
          }, {
            text: '\u786e\u8ba4\u53d6\u6d88',
            style: 'destructive',
            onPress: async () => {
              B(!0);
              try {
                await (0, y.api)(`/incidents/${e}/cancel`, {
                  method: 'POST'
                }), await L()
              } catch (e) {
                s.default.alert('\u64cd\u4f5c\u5931\u8d25', e?.message || '')
              } finally {
                B(!1)
              }
            }
          }])
        },
        disabled: W,
        style: {
          marginTop: 20
        }
      }), (0, S.jsx)(x.Btn, {
        label: "\u8fd4\u56de\u9996\u9875",
        variant: "ghost",
        onPress: () => z.replace('/(tabs)'),
        style: {
          marginTop: 10
        }
      }), !!P && (0, S.jsx)(n.default, {
        visible: !0,
        transparent: !0,
        animationType: "slide",
        onRequestClose: () => A(null),
        children: (0, S.jsxs)(f.default, {
          style: I.targetMask,
          children: [(0, S.jsx)(i.default, {
            style: {
              flex: 1
            },
            onPress: () => A(null)
          }), (0, S.jsxs)(f.default, {
            style: I.targetSheet,
            children: [(0, S.jsx)(d.default, {
              style: {
                fontSize: 16,
                fontWeight: '900',
                marginBottom: 10
              },
              children: "\u9009\u62e9\u547c\u53eb\u5bf9\u8c61"
            }), P.map(e => (0, S.jsxs)(i.default, {
              onPress: () => D(e),
              style: I.targetRow,
              children: [(0, S.jsx)(f.default, {
                style: I.targetAvatar,
                children: (0, S.jsx)(u.Ionicons, {
                  name: "person",
                  size: 16,
                  color: b.colors.teal
                })
              }), (0, S.jsxs)(f.default, {
                style: {
                  flex: 1
                },
                children: [(0, S.jsxs)(d.default, {
                  style: {
                    fontSize: 13.5,
                    fontWeight: '800'
                  },
                  children: [e.name, " ", (0, S.jsx)(d.default, {
                    style: {
                      color: b.colors.faint,
                      fontSize: 10.5,
                      fontWeight: '500'
                    },
                    children: e.label
                  })]
                }), (0, S.jsx)(d.default, {
                  style: {
                    fontSize: 11,
                    color: b.colors.faint,
                    marginTop: 2
                  },
                  children: e.phone
                })]
              }), (0, S.jsx)(u.Ionicons, {
                name: "call",
                size: 18,
                color: b.colors.primary
              })]
            }, `${e.userId||e.phone}-${e.label}`)), (0, S.jsx)(x.Btn, {
              label: "\u5173\u95ed",
              variant: "ghost",
              onPress: () => A(null),
              style: {
                marginTop: 10
              }
            })]
          })]
        })
      })]
    })
  }
  const I = c.default.create({
    success: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: b.colors.greenSoft,
      borderRadius: 12,
      padding: 11,
      marginBottom: 12
    },
    hero: {
      borderRadius: 20,
      padding: 18,
      flexDirection: 'row',
      alignItems: 'center',
      ...b.shadow.float
    },
    heroLabel: {
      color: 'rgba(255,255,255,0.82)',
      fontSize: 11.5,
      fontWeight: '700'
    },
    heroNumber: {
      color: '#fff',
      fontSize: 23,
      fontWeight: '900',
      letterSpacing: 1,
      marginTop: 5
    },
    heroPlace: {
      color: 'rgba(255,255,255,0.82)',
      fontSize: 11,
      marginTop: 7
    },
    etaBox: {
      width: 80,
      height: 80,
      borderRadius: 18,
      backgroundColor: 'rgba(255,255,255,0.15)',
      alignItems: 'center',
      justifyContent: 'center'
    },
    etaValue: {
      color: '#fff',
      fontSize: 30,
      fontWeight: '900',
      lineHeight: 34
    },
    etaLabel: {
      color: 'rgba(255,255,255,0.8)',
      fontSize: 9,
      marginTop: 2
    },
    stepper: {
      flexDirection: 'row'
    },
    stepDot: {
      width: 21,
      height: 21,
      borderRadius: 11,
      borderWidth: 2,
      borderColor: b.colors.lineStrong,
      backgroundColor: '#fff',
      alignItems: 'center',
      justifyContent: 'center'
    },
    stepLabel: {
      fontSize: 10.5,
      color: b.colors.faint,
      marginTop: 6
    },
    actionRow: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 14
    },
    carIcon: {
      width: 48,
      height: 48,
      borderRadius: 15,
      backgroundColor: b.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center'
    },
    supplyRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 13,
      borderTopWidth: 1,
      borderTopColor: b.colors.line,
      paddingTop: 11
    },
    supply: {
      flex: 1,
      backgroundColor: '#F8F9FA',
      borderRadius: 9,
      paddingVertical: 7,
      paddingHorizontal: 8
    },
    sectionTitle: {
      fontSize: 15.5,
      fontWeight: '900',
      marginTop: 22,
      marginBottom: 9
    },
    tlRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 9
    },
    tlIcon: {
      width: 30,
      height: 30,
      borderRadius: 10,
      backgroundColor: b.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center'
    },
    avatar: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: b.colors.primary,
      alignItems: 'center',
      justifyContent: 'center'
    },
    callBtn: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: b.colors.tealSoft,
      alignItems: 'center',
      justifyContent: 'center'
    },
    targetMask: {
      flex: 1,
      backgroundColor: 'rgba(17,20,26,0.35)',
      justifyContent: 'flex-end'
    },
    targetSheet: {
      backgroundColor: '#fff',
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 20,
      paddingBottom: 28,
      width: '100%',
      maxWidth: 560,
      alignSelf: 'center'
    },
    targetRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      paddingVertical: 11
    },
    targetAvatar: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: b.colors.tealSoft,
      alignItems: 'center',
      justifyContent: 'center'
    }
  })
}, 774, [12, 228, 101, 221, 238, 245, 28, 188, 109, 791, 790, 788, 792, 796, 798, 789, 6]);