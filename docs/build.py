#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
构建《软件定义网络（SDN）学习系统 操作指导书》PDF
用法：python3 docs/build.py
"""
import json
import os
import re
import sys
from weasyprint import HTML, CSS

BASE = os.path.dirname(os.path.abspath(__file__))
DOC = os.path.join(BASE, 'doc')
OUT_PDF = os.path.join(os.path.dirname(BASE), '软件定义网络SDN学习系统-操作指导书.pdf')
OUT_HTML = os.path.join(BASE, 'manual.html')

with open(os.path.join(BASE, 'bank.json'), encoding='utf-8') as f:
    BANK = json.load(f)

CH = {c['id']: c for c in BANK['chapters']}
QS = BANK['questions']
LETTER = 'ABCDEFGH'
TYPE_CN = {'single': '单选', 'multi': '多选', 'judge': '判断'}


def esc(s):
    return (str(s).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;'))


# ---------------------------------------------------------------- 自动编号与目录
def number_headings(html, state):
    """为 h1/h2/h3 分配 id，并收集目录条目"""
    def h1_sub(m):
        state['ch'] += 1
        state['sec'] = 0
        hid = 'ch%d' % state['ch']
        text = re.sub(r'<[^>]+>', '', m.group(2)).strip()
        state['toc'].append((1, text, hid))
        return '<h1 id="%s"%s>%s</h1>' % (hid, m.group(1) or '', m.group(2))

    def h2_sub(m):
        state['sec'] += 1
        state['sub'] = 0
        hid = 'ch%d-%d' % (state['ch'], state['sec'])
        text = re.sub(r'<[^>]+>', '', m.group(2)).strip()
        state['toc'].append((2, text, hid))
        return '<h2 id="%s">%s</h2>' % (hid, m.group(2))

    def h3_sub(m):
        state['sub'] += 1
        hid = 'ch%d-%d-%d' % (state['ch'], state['sec'], state['sub'])
        state['toc'].append((3, re.sub(r'<[^>]+>', '', m.group(2)).strip(), hid))
        return '<h3 id="%s">%s</h3>' % (hid, m.group(2))

    html = re.sub(r'<h1([^>]*)>(.*?)</h1>', h1_sub, html, flags=re.S)
    html = re.sub(r'<h2([^>]*)>(.*?)</h2>', h2_sub, html, flags=re.S)
    html = re.sub(r'<h3([^>]*)>(.*?)</h3>', h3_sub, html, flags=re.S)
    return html


def build_toc(toc):
    out = ['<section class="toc"><h1 class="nobreak" style="page-break-before:always">目　录</h1><ol>']
    for lvl, text, hid in toc:
        out.append('<li class="l%d"><a href="#%s">%s</a></li>' % (lvl, hid, esc(text)))
    out.append('</ol></section>')
    return ''.join(out)


def build_figlist(body):
    figs = re.findall(r'<figcaption>(.*?)</figcaption>', body, flags=re.S)
    tabs = re.findall(r'<div class="tabletitle">(.*?)</div>', body, flags=re.S)
    out = ['<section class="toc"><h1 class="nobreak" style="page-break-before:always">图表目录</h1>']
    out.append('<h2>插图目录</h2><ol style="list-style:none;padding:0">')
    for t in figs:
        out.append('<li style="font-size:9.6pt;line-height:1.85;border-bottom:.2mm dotted #d5dfef">%s</li>'
                   % re.sub(r'<[^>]+>', '', t))
    out.append('</ol>')
    out.append('<h2>表格目录</h2><ol style="list-style:none;padding:0">')
    for t in tabs:
        out.append('<li style="font-size:9.6pt;line-height:1.85;border-bottom:.2mm dotted #d5dfef">%s</li>'
                   % re.sub(r'<[^>]+>', '', t))
    out.append('</ol></section>')
    return ''.join(out)


# ---------------------------------------------------------------- 附录生成
def appendix_bank():
    """附录 A：题库全览与逐题解析"""
    out = ['<section><h1><span class="num">附录 A</span>题库全览与逐题解析</h1>']
    out.append('<div class="lead">本附录按章节顺序完整列出系统题库的 %d 道题目，包含题型、难度、知识点、'
               '全部选项、标准答案与解析，可作为纸质练习册与教师命题参考。题目编号与系统中显示的编号一致，'
               '便于在"题库浏览"中按编号检索。</div>' % len(QS))
    out.append('<p class="small">题型说明：单选＝只有一个正确选项；多选＝两个及以上正确选项；判断＝正确或错误。'
               '难度分为基础、进阶、挑战三级。标注"★"的题目为易错题，建议重点复习。</p>')
    for c in BANK['chapters']:
        qs = [q for q in QS if q['ch'] == c['id']]
        out.append('<h2>%s（%d 题）</h2>' % (esc(c['name']), len(qs)))
        out.append('<p class="small">学习目标：%s　建议学时：%d。</p>' % (esc(c['goal']), c['hours']))
        out.append('<div class="qbank">')
        for q in qs:
            ans = '、'.join(LETTER[i] for i in q['ans'])
            opts = '　'.join('%s. %s' % (LETTER[i], esc(o)) for i, o in enumerate(q['opts']))
            star = ' ★' if q['diff'] == 3 else ''
            out.append(
                '<div class="q"><div class="qh">%s　<span class="meta">［%s·%s·%s］%s</span></div>'
                '<div>%s</div><div class="opts">%s</div>'
                '<div class="ans">答案：%s　｜　解析：<span class="exp">%s</span></div></div>'
                % (q['id'], TYPE_CN[q['type']], {1: '基础', 2: '进阶', 3: '挑战'}[q['diff']],
                   esc(q['tag']), star, esc(q['q']), opts, ans, esc(q['exp']))
            )
        out.append('</div>')
    out.append('</section>')
    return ''.join(out)


def appendix_kp():
    """附录 B：知识点索引（按标签聚合）"""
    tags = {}
    for q in QS:
        tags.setdefault(q['tag'], []).append(q)
    out = ['<section><h1><span class="num">附录 B</span>知识点索引与复习卡</h1>']
    out.append('<div class="lead">本附录把 %d 道题目按 %d 个知识点标签聚合，每个标签给出核心要点（取该知识点下'
               '最具解释力的题干解析）、关联题目编号与常见易错方向，适合考前按知识点成组复习。</div>'
               % (len(QS), len(tags)))
    out.append('<p class="small">使用建议：先遮住"核心要点"自述一遍，再对照题目编号回到系统做针对性练习；'
               '同一知识点连续答对 2 题即可认为该点已掌握。</p>')
    keys = sorted(tags.keys(), key=lambda k: (-len(tags[k]), k))
    for i, k in enumerate(keys, 1):
        qs = tags[k]
        # 取解析最长的一条作为要点，信息量最大
        best = max(qs, key=lambda q: len(q['exp']))
        ids = '、'.join(q['id'] for q in qs[:12]) + ('…' if len(qs) > 12 else '')
        out.append('<h3>B-%02d　%s　<span class="muted" style="font-size:9pt;font-weight:400">（%d 题）</span></h3>'
                   % (i, esc(k), len(qs)))
        out.append('<p style="margin-bottom:1.4mm"><b>核心要点：</b>%s</p>' % esc(best['exp']))
        out.append('<p class="small" style="margin-bottom:3mm">关联题目：%s　｜　所属章节：%s</p>'
                   % (ids, esc(CH[best['ch']]['name'])))
    out.append('</section>')
    return ''.join(out)


def _paper(title, qs, note):
    out = ['<section><h1><span class="num">附录 C</span>%s</h1>' % title]
    out.append('<div class="lead">%s</div>' % note)
    out.append('<p class="small">建议限时 %d 分钟，闭卷完成；答案与解析见本卷末尾。'
               % max(10, int(len(qs) * 0.8)))
    for i, q in enumerate(qs, 1):
        opts = '<br/>'.join('%s. %s' % (LETTER[j], esc(o)) for j, o in enumerate(q['opts']))
        out.append('<div class="qbank"><div class="q"><div class="qh">%d.（%s）%s</div>'
                   '<div class="opts">%s</div></div></div>' % (i, TYPE_CN[q['type']], esc(q['q']), opts))
    out.append('<h2>参考答案</h2><table class="long"><thead><tr>'
               '<th style="width:12mm">题号</th><th style="width:22mm">答案</th>'
               '<th style="width:12mm">题号</th><th style="width:22mm">答案</th>'
               '<th style="width:12mm">题号</th><th style="width:22mm">答案</th>'
               '<th style="width:12mm">题号</th><th>答案</th></tr></thead><tbody>')
    for r in range(0, len(qs), 4):
        row = '<tr>'
        for c in range(4):
            if r + c < len(qs):
                q = qs[r + c]
                row += '<td class="c">%d</td><td>%s</td>' % (r + c + 1, '、'.join(LETTER[i] for i in q['ans']))
            else:
                row += '<td></td><td></td>'
        row += '</tr>'
        out.append(row)
    out.append('</tbody></table></section>')
    return ''.join(out)


def appendix_papers():
    """附录 C：章节自测卷 + 综合模拟卷"""
    parts = []
    # 章节自测卷：每章抽 20 题
    for ci, c in enumerate(BANK['chapters']):
        qs = [q for q in QS if q['ch'] == c['id']]
        singles = [q for q in qs if q['type'] == 'single'][:14]
        multis = [q for q in qs if q['type'] == 'multi'][:9]
        judges = [q for q in qs if q['type'] == 'judge'][:7]
        sel = singles + multis + judges
        if ci > 0:
            parts.append('<div class="pagebreak"></div>')
        parts.append(_paper('章节自测卷（第 %d 章 %s）' % (c['no'], esc(c['short'])), sel,
                            '本卷从"第 %d 章 %s"题库中抽取 10 道单选、6 道多选、4 道判断，用于章节学习后的即时检测。'
                            % (c['no'], esc(c['name']))).replace('附录 C', '附录 C'))
    html = ''.join(parts)
    html = html.replace('<span class="num">附录 C</span>章节自测卷（第 ',
                        '<span class="num">附录 C</span>章节自测卷（第 ', 1)

    # 综合模拟卷 3 套
    sim = []
    for n in range(3):
        start = n * 60
        singles = [q for q in QS if q['type'] == 'single'][start:start + 30]
        multis = [q for q in QS if q['type'] == 'multi'][start // 3:start // 3 + 10]
        judges = [q for q in QS if q['type'] == 'judge'][start // 4:start // 4 + 10]
        sim.append('<div class="pagebreak"></div>')
        sim.append(_paper('综合模拟卷（第 %d 套）' % (n + 1), singles + multis + judges,
                          '本卷按正式考试结构组卷：30 道单选（每题 2 分）、10 道多选（每题 3 分）、10 道判断（每题 1 分），'
                          '满分 100 分，建议 90 分钟完成。').replace('附录 C', '附录 C'))
    return html + ''.join(sim)


# ---------------------------------------------------------------- 组装
PARTS = [
    ('00_cover.html', 'cover'),
    ('01_copyright.html', 'front'),
    ('02_preface.html', 'front'),
    ('03_guide.html', 'front'),
]


def main():
    body = []
    for fn, _ in PARTS:
        p = os.path.join(DOC, fn)
        if os.path.exists(p):
            body.append(open(p, encoding='utf-8').read())

    state = {'ch': 0, 'sec': 0, 'sub': 0, 'toc': []}
    ch_html = []
    for i in range(1, 12):
        p = os.path.join(DOC, 'ch%02d.html' % i)
        if not os.path.exists(p):
            continue
        html = open(p, encoding='utf-8').read()
        ch_html.append(number_headings(html, state))

    # 自动生成附录 A/B/C（编号由 state 递增），须排在作者编写的 D/E 之前，
    # 以符合前言表 0-1 的"附录 A 题库 → B 知识点 → C 自测卷 → D 命令速查 → E 教学表单"顺序
    auto = appendix_bank() + appendix_kp() + appendix_papers()
    ch_html.append(number_headings(auto, state))

    # 作者编写的附录 D/E（其 h1 已含"附录 D/E"前缀），排在 A/B/C 之后
    for fn in ['ch90.html', 'ch91.html', 'ch92.html', 'ch93.html', 'ch94.html',
              'ch95.html', 'ch96.html']:
        p = os.path.join(DOC, fn)
        if os.path.exists(p):
            ch_html.append(number_headings(open(p, encoding='utf-8').read(), state))

    chapters = ''.join(ch_html)
    toc_html = build_toc([t for t in state['toc'] if t[0] <= 2])
    fig_html = build_figlist(chapters)

    html = ('<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">'
            '<title>软件定义网络（SDN）学习系统 操作指导书</title>'
            '<link rel="stylesheet" href="doc/style.css"></head><body>'
            + ''.join(body) + toc_html + fig_html + chapters + '</body></html>')

    with open(OUT_HTML, 'w', encoding='utf-8') as f:
        f.write(html)

    doc = HTML(string=html, base_url=BASE).render()
    doc.write_pdf(OUT_PDF)
    print('PDF 页数：%d' % len(doc.pages))
    print('输出：%s' % OUT_PDF)


if __name__ == '__main__':
    main()
