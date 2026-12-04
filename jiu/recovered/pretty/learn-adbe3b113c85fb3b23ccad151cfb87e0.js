__d(function(g, r, _i, a, m, _e, d) {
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
      return S
    }
  });
  var t = r(d[0]),
    o = e(r(d[1])),
    s = e(r(d[2])),
    n = e(r(d[3])),
    i = e(r(d[4])),
    l = e(r(d[5])),
    c = r(d[6]),
    f = r(d[7]),
    h = r(d[8]),
    u = r(d[9]),
    x = r(d[10]),
    p = r(d[11]),
    y = r(d[12]),
    j = r(d[13]),
    b = r(d[14]);

  function S() {
    const e = (0, h.useRouter)(),
      [n, S] = (0, t.useState)('course'),
      [T, z] = (0, t.useState)([]),
      [C, I] = (0, t.useState)([]),
      [k, R] = (0, t.useState)([]),
      [F, D] = (0, t.useState)(null),
      [A, B] = (0, t.useState)(!0),
      [W, P] = (0, t.useState)(!1),
      [E, L] = (0, t.useState)(''),
      v = (0, t.useCallback)(async () => {
        const [e, t, o] = await Promise.all([(0, p.api)('/courses').catch(() => ({
          items: []
        })), (0, p.api)('/assistant/simulations').catch(() => ({
          items: []
        })), (0, p.api)('/training/sessions').catch(() => ({
          items: []
        }))]);
        z(e.items || []), I(t.items || []), R(o.items || []), B(!1)
      }, []);
    (0, h.useFocusEffect)((0, t.useCallback)(() => {
      v()
    }, [v]));
    const O = async e => {
      await (0, p.api)(`/courses/${e.id}/progress`, {
        method: 'PUT',
        body: {
          progress: 100
        }
      }), z(t => t.map(t => t.id === e.id ? {
        ...t,
        progress: 100
      } : t))
    }, M = async e => {
      L(e.id);
      try {
        e.mine ? await (0, p.api)(`/training/sessions/${e.id}/cancel`, {
          method: 'POST'
        }) : await (0, p.api)(`/training/sessions/${e.id}/enroll`, {
          method: 'POST'
        }), await v()
      } catch (e) {} finally {
        L('')
      }
    }, q = T.filter(e => e.progress >= 100).length;
    return (0, b.jsxs)(u.Screen, {
      edges: ['top'],
      refreshControl: (0, b.jsx)(s.default, {
        refreshing: W,
        onRefresh: async () => {
          P(!0), await v(), P(!1)
        },
        tintColor: j.colors.primary
      }),
      children: [(0, b.jsxs)(l.default, {
        style: w.header,
        children: [(0, b.jsx)(x.BrandLockup, {
          compact: !0
        }), (0, b.jsx)(l.default, {
          style: w.badge,
          children: (0, b.jsx)(f.Ionicons, {
            name: "ribbon",
            size: 16,
            color: j.colors.teal
          })
        })]
      }), (0, b.jsx)(i.default, {
        style: w.title,
        children: "\u6025\u6551\u5b66\u4e60"
      }), (0, b.jsx)(i.default, {
        style: w.sub,
        children: "\u638c\u63e1\u5173\u952e\u6280\u80fd\uff0c\u6210\u4e3a\u793e\u533a\u5b88\u62a4\u8005"
      }), (0, b.jsxs)(c.LinearGradient, {
        colors: ['#149C98', '#0E7673'],
        start: {
          x: 0,
          y: 0
        },
        end: {
          x: 1,
          y: 1
        },
        style: w.hero,
        children: [(0, b.jsx)(l.default, {
          style: w.heroOrb
        }), (0, b.jsxs)(l.default, {
          style: {
            flex: 1
          },
          children: [(0, b.jsx)(i.default, {
            style: {
              color: 'rgba(255,255,255,0.82)',
              fontSize: 11,
              fontWeight: '700',
              letterSpacing: 1
            },
            children: "SMART RESCUE ACADEMY"
          }), (0, b.jsx)(i.default, {
            style: {
              color: '#fff',
              fontSize: 21,
              fontWeight: '900',
              marginTop: 7
            },
            children: "\u5b66\u4e00\u95e8\u6551\u547d\u6280\u80fd"
          }), (0, b.jsx)(i.default, {
            style: {
              color: 'rgba(255,255,255,0.78)',
              fontSize: 11,
              marginTop: 6
            },
            children: "\u8bfe\u7a0b \xb7 \u60c5\u666f\u6f14\u7ec3 \xb7 \u6301\u8bc1\u8003\u6838"
          }), (0, b.jsxs)(l.default, {
            style: {
              flexDirection: 'row',
              gap: 16,
              marginTop: 14
            },
            children: [(0, b.jsxs)(l.default, {
              children: [(0, b.jsx)(i.default, {
                style: w.heroNum,
                children: T.length
              }), (0, b.jsx)(i.default, {
                style: w.heroLabel,
                children: "\u95e8\u8bfe\u7a0b"
              })]
            }), (0, b.jsxs)(l.default, {
              children: [(0, b.jsx)(i.default, {
                style: w.heroNum,
                children: q
              }), (0, b.jsx)(i.default, {
                style: w.heroLabel,
                children: "\u5df2\u5b66\u5b8c"
              })]
            }), (0, b.jsxs)(l.default, {
              children: [(0, b.jsx)(i.default, {
                style: w.heroNum,
                children: C.length
              }), (0, b.jsx)(i.default, {
                style: w.heroLabel,
                children: "\u4e2a\u6f14\u7ec3"
              })]
            })]
          })]
        }), (0, b.jsx)(l.default, {
          style: w.heroIcon,
          children: (0, b.jsx)(f.Ionicons, {
            name: "medkit",
            size: 40,
            color: "rgba(255,255,255,0.9)"
          })
        })]
      }), (0, b.jsx)(l.default, {
        style: w.segment,
        children: [
          ['course', '\u6025\u6551\u8bfe\u7a0b'],
          ['sim', '\u60c5\u666f\u6f14\u7ec3'],
          ['train', '\u57f9\u8bad\u4e0e\u8003\u6838']
        ].map(([e, t]) => (0, b.jsx)(o.default, {
          onPress: () => S(e),
          style: [w.segItem, n === e && w.segOn],
          children: (0, b.jsx)(i.default, {
            style: [w.segText, n === e && {
              color: j.colors.primary,
              fontWeight: '800'
            }],
            children: t
          })
        }, e))
      }), A ? (0, b.jsx)(u.Loading, {}) : 'course' === n ? 0 === T.length ? (0, b.jsx)(u.Empty, {
        icon: "book-outline",
        title: "\u6682\u65e0\u8bfe\u7a0b",
        desc: "\u7ba1\u7406\u5458\u53d1\u5e03\u8bfe\u7a0b\u540e\u4f1a\u663e\u793a\u5728\u8fd9\u91cc"
      }) : T.map(e => {
        const t = F === e.id;
        return (0, b.jsxs)(u.Card, {
          style: {
            marginBottom: 10
          },
          children: [(0, b.jsx)(o.default, {
            onPress: () => D(t ? null : e.id),
            children: (0, b.jsxs)(l.default, {
              style: {
                flexDirection: 'row',
                gap: 12
              },
              children: [(0, b.jsx)(l.default, {
                style: [w.courseIcon, {
                  backgroundColor: e.progress >= 100 ? j.colors.greenSoft : j.colors.primarySoft
                }],
                children: (0, b.jsx)(f.Ionicons, {
                  name: e.progress >= 100 ? 'checkmark-done' : 'heart',
                  size: 21,
                  color: e.progress >= 100 ? j.colors.green : j.colors.primary
                })
              }), (0, b.jsxs)(l.default, {
                style: {
                  flex: 1
                },
                children: [(0, b.jsxs)(l.default, {
                  style: {
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 7
                  },
                  children: [(0, b.jsx)(u.AppText, {
                    style: {
                      fontSize: 14.5,
                      fontWeight: '900',
                      flex: 1
                    },
                    children: e.title
                  }), (0, b.jsx)(u.Badge, {
                    text: e.progress >= 100 ? '\u5df2\u5b8c\u6210' : `${e.progress}%`,
                    tone: e.progress >= 100 ? 'green' : 'gray'
                  })]
                }), (0, b.jsxs)(u.AppText, {
                  style: {
                    fontSize: 10.5,
                    color: j.colors.faint,
                    marginTop: 5
                  },
                  children: [e.category, " \xb7 ", e.minutes, " \u5206\u949f \xb7 ", e.steps.length, " \u4e2a\u6b65\u9aa4"]
                }), (0, b.jsx)(l.default, {
                  style: w.progressTrack,
                  children: (0, b.jsx)(l.default, {
                    style: [w.progressFill, {
                      width: `${e.progress}%`
                    }]
                  })
                })]
              }), (0, b.jsx)(f.Ionicons, {
                name: t ? 'chevron-up' : 'chevron-down',
                size: 17,
                color: j.colors.faint
              })]
            })
          }), t && (0, b.jsxs)(l.default, {
            style: {
              marginTop: 14
            },
            children: [e.steps.map((e, t) => (0, b.jsxs)(l.default, {
              style: w.stepRow,
              children: [(0, b.jsx)(l.default, {
                style: w.stepNum,
                children: (0, b.jsx)(i.default, {
                  style: {
                    fontSize: 10,
                    color: j.colors.primary,
                    fontWeight: '900'
                  },
                  children: t + 1
                })
              }), (0, b.jsx)(i.default, {
                style: {
                  flex: 1,
                  fontSize: 12.5,
                  color: j.colors.sub,
                  lineHeight: 20
                },
                children: e
              })]
            }, t)), e.progress < 100 && (0, b.jsx)(u.Btn, {
              small: !0,
              label: "\u6807\u8bb0\u4e3a\u5df2\u5b66\u5b8c",
              variant: "soft",
              onPress: () => O(e),
              style: {
                marginTop: 10
              }
            })]
          })]
        }, e.id)
      }) : 'sim' === n ? (0, b.jsxs)(b.Fragment, {
        children: [C.map(t => (0, b.jsx)(o.default, {
          onPress: () => e.push(`/simulation/${t.id}`),
          style: {
            marginBottom: 10
          },
          children: (0, b.jsxs)(u.Card, {
            style: {
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12
            },
            children: [(0, b.jsx)(l.default, {
              style: w.simIcon,
              children: (0, b.jsx)(i.default, {
                style: {
                  fontSize: 25
                },
                children: t.icon
              })
            }), (0, b.jsxs)(l.default, {
              style: {
                flex: 1
              },
              children: [(0, b.jsxs)(l.default, {
                style: {
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 7
                },
                children: [(0, b.jsx)(u.AppText, {
                  style: {
                    fontSize: 14.5,
                    fontWeight: '900',
                    flex: 1
                  },
                  children: t.title
                }), (0, b.jsx)(u.Badge, {
                  text: t.difficulty,
                  tone: '\u8fdb\u9636' === t.difficulty ? 'amber' : 'teal'
                })]
              }), (0, b.jsx)(u.AppText, {
                style: {
                  fontSize: 11.5,
                  color: j.colors.sub,
                  marginTop: 5,
                  lineHeight: 18
                },
                numberOfLines: 2,
                children: t.summary
              }), (0, b.jsxs)(u.AppText, {
                style: {
                  fontSize: 10,
                  color: j.colors.faint,
                  marginTop: 6
                },
                children: ["\u9884\u8ba1 ", t.minutes, " \u5206\u949f \xb7 \u9010\u8f6e\u51b3\u7b56\u8bc4\u5206"]
              })]
            }), (0, b.jsx)(f.Ionicons, {
              name: "chevron-forward",
              size: 17,
              color: j.colors.faint
            })]
          })
        }, t.id)), 0 === C.length && (0, b.jsx)(u.Empty, {
          icon: "game-controller-outline",
          title: "\u6682\u65e0\u6f14\u7ec3"
        })]
      }) : (0, b.jsxs)(b.Fragment, {
        children: [(0, b.jsx)(o.default, {
          onPress: () => e.push('/quiz'),
          children: (0, b.jsxs)(c.LinearGradient, {
            colors: ['#FFF4F5', '#FFFFFF'],
            start: {
              x: 0,
              y: 0
            },
            end: {
              x: 1,
              y: 1
            },
            style: w.quizCard,
            children: [(0, b.jsx)(l.default, {
              style: w.quizIcon,
              children: (0, b.jsx)(f.Ionicons, {
                name: "clipboard",
                size: 22,
                color: j.colors.primary
              })
            }), (0, b.jsxs)(l.default, {
              style: {
                flex: 1
              },
              children: [(0, b.jsx)(i.default, {
                style: {
                  fontSize: 15,
                  fontWeight: '900'
                },
                children: "\u6025\u6551\u77e5\u8bc6\u8003\u6838"
              }), (0, b.jsx)(i.default, {
                style: {
                  fontSize: 11,
                  color: j.colors.sub,
                  marginTop: 4
                },
                children: "\u968f\u673a 10 \u9898 \xb7 80 \u5206\u5408\u683c \xb7 \u5373\u65f6\u89e3\u6790"
              })]
            }), (0, b.jsx)(f.Ionicons, {
              name: "chevron-forward",
              size: 18,
              color: j.colors.faint
            })]
          })
        }), (0, b.jsx)(i.default, {
          style: w.sectionTitle,
          children: "\u7ebf\u4e0b\u57f9\u8bad"
        }), 0 === k.length ? (0, b.jsx)(u.Empty, {
          icon: "school-outline",
          title: "\u6682\u65e0\u5f00\u653e\u57f9\u8bad",
          desc: "\u8f96\u533a\u53d1\u5e03\u57f9\u8bad\u540e\u4f1a\u663e\u793a\u5728\u8fd9\u91cc"
        }) : k.map(e => (0, b.jsxs)(u.Card, {
          style: {
            marginBottom: 10
          },
          children: [(0, b.jsxs)(l.default, {
            style: {
              flexDirection: 'row',
              gap: 12
            },
            children: [(0, b.jsxs)(l.default, {
              style: w.dateBox,
              children: [(0, b.jsx)(i.default, {
                style: {
                  fontSize: 17,
                  fontWeight: '900',
                  color: j.colors.primary
                },
                children: new Date(e.startsAt).getDate() || '\u2014'
              }), (0, b.jsxs)(i.default, {
                style: {
                  fontSize: 9,
                  color: j.colors.faint
                },
                children: [new Date(e.startsAt).getMonth() + 1, " \u6708"]
              })]
            }), (0, b.jsxs)(l.default, {
              style: {
                flex: 1
              },
              children: [(0, b.jsx)(u.AppText, {
                style: {
                  fontSize: 14,
                  fontWeight: '900'
                },
                children: e.title
              }), (0, b.jsxs)(u.AppText, {
                style: {
                  fontSize: 10.5,
                  color: j.colors.faint,
                  marginTop: 4
                },
                children: [(0, y.dateTime)(e.startsAt), " \xb7 ", e.location || e.place]
              }), (0, b.jsxs)(u.AppText, {
                style: {
                  fontSize: 10.5,
                  color: j.colors.faint,
                  marginTop: 3
                },
                children: ["\u5269\u4f59 ", e.remaining, " / ", e.quota, " \u540d\u989d"]
              })]
            })]
          }), (0, b.jsxs)(l.default, {
            style: {
              flexDirection: 'row',
              alignItems: 'center',
              marginTop: 12,
              gap: 8
            },
            children: [(0, b.jsx)(u.Badge, {
              text: e.category || '\u6025\u6551\u57f9\u8bad',
              tone: "teal"
            }), (0, b.jsx)(l.default, {
              style: {
                flex: 1
              }
            }), (0, b.jsx)(u.Btn, {
              small: !0,
              label: e.mine ? '\u53d6\u6d88\u62a5\u540d' : e.remaining <= 0 ? '\u5df2\u6ee1\u5458' : '\u62a5\u540d',
              variant: e.mine ? 'ghost' : 'primary',
              disabled: !e.mine && e.remaining <= 0,
              loading: E === e.id,
              onPress: () => M(e)
            })]
          })]
        }, e.id)), (0, b.jsxs)(o.default, {
          onPress: () => e.push('/training'),
          style: w.moreLink,
          children: [(0, b.jsx)(i.default, {
            style: {
              color: j.colors.primary,
              fontSize: 12,
              fontWeight: '800'
            },
            children: "\u67e5\u770b\u6211\u7684\u57f9\u8bad\u8bb0\u5f55"
          }), (0, b.jsx)(f.Ionicons, {
            name: "arrow-forward",
            size: 14,
            color: j.colors.primary
          })]
        })]
      }), (0, b.jsx)(l.default, {
        style: {
          alignItems: 'center',
          marginTop: 24
        },
        children: (0, b.jsx)(i.default, {
          style: {
            fontSize: 9.5,
            color: j.colors.faint,
            letterSpacing: .8
          },
          children: "\u667a\u62a4\u65b9\u821f \xb7 SMART RESCUE ACADEMY"
        })
      })]
    })
  }
  const w = n.default.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 4,
      paddingBottom: 10
    },
    badge: {
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: '#fff',
      alignItems: 'center',
      justifyContent: 'center',
      ...j.shadow.card
    },
    title: {
      fontSize: 24,
      fontWeight: '900',
      letterSpacing: 1
    },
    sub: {
      fontSize: 11.5,
      color: j.colors.faint,
      marginTop: 5
    },
    hero: {
      borderRadius: 22,
      padding: 18,
      marginTop: 14,
      flexDirection: 'row',
      alignItems: 'center',
      overflow: 'hidden',
      ...j.shadow.float
    },
    heroOrb: {
      position: 'absolute',
      right: -26,
      top: -40,
      width: 140,
      height: 140,
      borderRadius: 70,
      backgroundColor: 'rgba(255,255,255,0.09)'
    },
    heroNum: {
      color: '#fff',
      fontSize: 19,
      fontWeight: '900'
    },
    heroLabel: {
      color: 'rgba(255,255,255,0.7)',
      fontSize: 9,
      marginTop: 2
    },
    heroIcon: {
      width: 70,
      height: 70,
      borderRadius: 22,
      backgroundColor: 'rgba(255,255,255,0.14)',
      alignItems: 'center',
      justifyContent: 'center'
    },
    segment: {
      flexDirection: 'row',
      backgroundColor: '#fff',
      borderRadius: 14,
      padding: 4,
      marginTop: 16,
      marginBottom: 12,
      ...j.shadow.card
    },
    segItem: {
      flex: 1,
      height: 36,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center'
    },
    segOn: {
      backgroundColor: j.colors.primarySoft
    },
    segText: {
      fontSize: 12,
      color: j.colors.sub,
      fontWeight: '700'
    },
    courseIcon: {
      width: 42,
      height: 42,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center'
    },
    progressTrack: {
      height: 4,
      borderRadius: 2,
      backgroundColor: '#F0F1F3',
      marginTop: 9,
      overflow: 'hidden'
    },
    progressFill: {
      height: 4,
      borderRadius: 2,
      backgroundColor: j.colors.primary
    },
    stepRow: {
      flexDirection: 'row',
      gap: 9,
      marginBottom: 9
    },
    stepNum: {
      width: 20,
      height: 20,
      borderRadius: 7,
      backgroundColor: j.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 1
    },
    simIcon: {
      width: 52,
      height: 52,
      borderRadius: 16,
      backgroundColor: '#F7F8F9',
      alignItems: 'center',
      justifyContent: 'center'
    },
    quizCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      borderRadius: 18,
      padding: 15,
      borderWidth: 1,
      borderColor: j.colors.line
    },
    quizIcon: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: '#fff',
      alignItems: 'center',
      justifyContent: 'center'
    },
    sectionTitle: {
      fontSize: 15.5,
      fontWeight: '900',
      marginTop: 20,
      marginBottom: 9
    },
    dateBox: {
      width: 48,
      height: 52,
      borderRadius: 13,
      backgroundColor: j.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center'
    },
    moreLink: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      marginTop: 8
    }
  })
}, 763, [12, 245, 132, 28, 188, 109, 790, 791, 788, 792, 793, 796, 798, 789, 6]);