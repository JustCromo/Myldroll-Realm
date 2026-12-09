"""Icone 16x16: reliquie, interfaccia, Presagi, Titoli. Cornice per gruppo/rarita' + simbolo centrato."""
from sprites import canvas, ellipse, rect, outline

CENTER = 7   # pixel centrale: cornici larghe 15 (0..14), simboli di larghezza e altezza dispari

def frame(kind, fill='P', ring=None, edge='K'):
    c = canvas(16)
    if kind == 'quadro':
        rect(c, 1, 1, 13, 13, fill)
        for x, y in ((1, 1), (13, 1), (1, 13), (13, 13)):
            c[y][x] = None
    elif kind == 'tondo':
        ellipse(c, 7.5, 7.5, 6.6, 6.6, fill)
    if ring:
        src = [r[:] for r in c]
        for y in range(16):
            for x in range(16):
                if src[y][x] and any(not (0 <= x + dx < 16 and 0 <= y + dy < 16) or src[y + dy][x + dx] is None
                                     for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    c[y][x] = ring
    outline(c, edge)
    return c

def symbol(rows, edge='K'):
    """Simbolo con contorno, su una tela 16x16, centrato su CENTER."""
    s = canvas(16)
    w, h = len(rows[0]), len(rows)
    ox, oy = CENTER - w // 2, CENTER - h // 2
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch != '.':
                s[y + oy][x + ox] = ch
    if edge:
        outline(s, edge)
    return s

def compose(fr, sy):
    c = [r[:] for r in fr] if fr else canvas(16)
    for y in range(16):
        for x in range(16):
            if sy[y][x]:
                c[y][x] = sy[y][x]
    return c

# ---------------- simboli (larghezza e altezza dispari) ----------------
S = {
    # reliquie normali
    'ferroDiCavallo': ['..SSS..', '.SSSSS.', 'SS...SS', 'S.....S', 'S.....S', 'SS...SS', 'SS...SS'],
    'quadrifoglio': ['.GG.GG.', 'GLG.GLG', '.GGgGG.', '..ggg..', '.GGgGG.', 'GLG.GLG', '.GG.GG.'],
    'bussolaIncrinata': ['..YYY..', '.YWWWY.', 'YWWRWWY', 'YWkRWWY', 'YWWSkWY', '.YWWWk.', '..YYY..'],
    'borsaBucata': ['..e.e..', '...e...', '..ooo..', '.ooooo.', 'ooooook', 'oooookk', '.oooo.Y'],
    'cornoDaCaccia': ['......P', '.....PP', '....PP.', 'Y.PPPP.', 'YPPPP..', 'YPPP...', 'Y......'],
    'zannaDiLupo': ['eeeee', '.WWW.', '.WWW.', '..WWW', '..WWW', '...WW', '....W'],
    'scarpeLeggere': ['W......', 'WW.....', '.WWoo..', '..ooo..', '..oooo.', '.oooooo', '.eeeeee'],
    'trifoglioSecco': ['.tt.tt.', 'tTTtTTt', '.tTTTt.', '..tTt..', '...t...', '...t...', '..t....'],
    'amuletoDiSale': ['e.....e', '.e...e.', '..eee..', '..WWW..', '.WWCWW.', '..WWW..', '...W...'],
    'lanternaDiLucciole': ['..kkk..', '..k.k..', '.kkkkk.', '.kyYyk.', '.kYyYk.', '.kyYyk.', '.kkkkk.'],
    'salvadanaio': ['...YYY.', '.QQQQQ.', 'QQkQQQQ', 'QQQQQQQ', '.QQQQQ.', '.Q...Q.', '.Q...Q.'],
    'tesseraDelMercante': ['ppppppp', 'pWWWWWp', 'pWYWWWp', 'pYYYWWp', 'pWYWkWp', 'pWWWWWp', 'ppppppp'],
    'sacchettoDiPelle': ['..e.e..', '...e...', '..ooo..', '.ooooo.', 'ooooooo', 'ooooooo', '.ooooo.'],
    'monetaDimenticata': ['..YYY..', '.YyyyY.', 'YyYYYyY', 'YyYYYyY', 'YyYYYGY', '.YyyGG.', '..YGG..'],
    'mappaStrappata': ['PPPPP..', 'PpPPPP.', 'PPPRPPP', 'PPRPRPP', 'PPPRPPp', '.PPPPPP', '..PPPPP'],
    # reliquie rare
    'coronaDiMuschio': ['Y..Y..Y', 'G.GGG.G', 'GGGGGGG', 'GLGYGLG', 'GGGGGGG'],
    'spadaRunica': ['......W', '.....WW', '....WB.', '...WW..', 'Y.WW...', '.YY....', 'eYY....'],
    'sigilloDelMercante': ['..RRR..', '.RRRRR.', 'RRYYYRR', 'RRYRYRR', 'RRYYYRR', '.RRRRR.', '..RRR..'],
    'coppaDiCristallo': ['CCCCCCC', 'CWCCCCC', '.CCCCC.', '..CCC..', '...C...', '...C...', '.CCCCC.'],
    'astrolabio': ['..YYY..', '.Y.Y.Y.', 'Y..Y..Y', 'YYYEYYY', 'Y..Y..Y', '.Y.Y.Y.', '..YYY..'],
    'occhioDiPietra': ['..SSS..', '.SSSSS.', 'SSWWWSS', 'SWWBWWS', 'SSWWWSS', '.SSSSS.', '..SSS..'],
    'forzierePiccolo': ['.ooooo.', 'oeeeeeo', 'ooooooo', 'YYYkYYY', 'ooooooo', 'ooooooo', 'eeeeeee'],
    # reliquie dei draghi
    'scagliaDiFuoco': ['..RRR..', '.RRRRR.', 'RRYRRRR', 'RRRYRRR', '.RRRRR.', '..RRR..', '...R...'],
    'cuoreDiBrace': ['.RR.RR.', 'RRRRRRR', 'RRYYYRR', 'RRYWYRR', '.RRYRR.', '..RRR..', '...R...'],
    'perlaDiMarea': ['..WWW..', '.WWWWW.', 'WWWWWCW', 'WWWWWCW', 'WWWWCCW', '.WCCCW.', '..WWW..'],
    'conchigliaDelleMaree': ['...B...', '..BCB..', '.BCBCB.', 'BCBCBCB', 'BCBCBCB', '.BBBBB.', '..bbb..'],
    'piumaDiTempesta': ['......W', '.....WW', '....WSW', '...WSW.', '..WSW..', '.WSW...', 'S......'],
    'occhioDelCiclone': ['.SSSSS.', 'S.....S', 'S.SSS.S', 'S.S.S.S', 'S.S...S', 'S.SSSSS', 'S......'],
    'scudoDiPietra': ['SSSSSSS', 'SPSSSSS', 'SSSsSSS', 'SSSsSSS', '.SSsSS.', '..SSS..', '...S...'],
    'cuoreDiGranito': ['.SS.SS.', 'SPSSSsS', 'SSSsSSS', 'SsSSSSS', '.SSSsS.', '..SSS..', '...S...'],
    'lacrimaDiGhiaccio': ['...C...', '..CCC..', '.CCWCC.', 'CCWWCCC', 'CCCCCCC', '.CCCCC.', '..CCC..'],
    'cristalloDiGelo': ['...W...', '..WCW..', '..WCW..', '.WCCCW.', '.WCWCW.', '..WCW..', '...W...'],
    'semeAntico': ['...G...', '..GLG..', '...G...', '..ooo..', '.ooOoo.', '.ooooo.', '..ooo..'],
    'coronaDiRami': ['L..L..L', 'e.LeL.e', 'eeeeeee', 'eLeLeLe', 'eeeeeee'],
    'zannaDOro': ['eeeee', '.YYY.', '.YyY.', '..YYY', '..YyY', '...YY', '....Y'],
    'coronaDOro': ['Y..Y..Y', 'Y.YYY.Y', 'YYYYYYY', 'YRYWYRY', 'YYYYYYY'],
    'velloDOmbra': ['.vvvvv.', 'vVvVvVv', 'vvvvvvv', 'vVvVvVv', 'vvvvvvv', '.v.v.v.', '.v.v.v.'],
    'occhioDOmbra': ['..vvv..', '.vWWWv.', 'vWWkWWv', 'vWkkkWv', 'vWWkWWv', '.vWWWv.', '..vvv..'],
    # interfaccia
    'forza': ['..W..', '.WWW.', '.WCW.', '.WCW.', '.WCW.', '.WCW.', 'YYYYY', '..e..', '..Y..'],
    'fortuna': ['.GGG.GGG.', 'GLGGGLGGG', 'GGGG.GGGG', '.GGgGgGG.', '...ggg...', '.GGgGgGG.', 'GGGG.GGGG', 'GLGGGLGGG', '.GGG.GGG.'],
    'astuzia': ['O.......O', 'OO.....OO', 'OOO...OOO', 'OOOOOOOOO', 'OWkOOOkWO', 'OWWOOOWWO', '.WWWOWWW.', '..WWkWW..', '...WWW...'],
    'aggiusto': ['...YYY...', '.YYYYYYY.', '.YYYkYYY.', 'YYYYkYYYY', 'YYkkkkkYY', 'YYYYkYYYY', '.YYYkYYY.', '.YkkkkkY.', '...YYY...'],
    'reliquia': ['....V....', '...VVV...', '..VVWVV..', '.VVWVVVV.', 'VVVVVVVVV', '.VVVVVvV.', '..VVVvV..', '...VvV...', '....v....'],
    'zaino': ['...eee...', '..e...e..', '.ooooooo.', 'ooooooooo', 'ooYYYYYoo', 'ooYkYYYoo', 'ooooooooo', 'ooooooooo', '.eeeeeee.'],
    'scheda': ['PPPPPPP..', 'PkkkPPPP.', 'PPPPPPPPP', 'PkkkkkPPP', 'PPPPPPPPP', 'PkkkkPPPP', 'PPPPPPPPP', 'PkkkkkkPP', 'PPPPPPPPP'],
    'presagio': ['...VVV...', '.VVVVVVV.', '.VYYVVVV.', 'VYYVVVVVV', 'VYYVVVWVV', 'VYYVVVVVV', '.VYYVVVV.', '.VVVVVVV.', '...VVV...'],
    'titolo': ['..YYYYY..', '.YYyyyYY.', 'YYyYYYyYY', 'YyYYWYYyY', 'YyYYYYYyY', '.YYyyyYY.', '..YYYYY..', '..R...R..', '.RR...RR.'],
    # presagi (su fondo notte)
    'luna_piena': ['..WWW..', '.WWWWW.', 'WWWWyWW', 'WWyWWWW', 'WWWWWyW', '.WyWWW.', '..WWW..'],
    'mercato_nero': ['..S.S..', '...S...', '..SSS..', '.SSSSS.', 'SSYYYSS', 'SSYSYSS', '.SSSSS.'],
    'vento_favorevole': ['.WWWW..', '.....W.', 'WWWWW..', '.......', '..WWWWW', '.W.....', '..WWWW.'],
    'anno_di_magra': ['.T...T.', 'T.T.T.T', '.T.T.T.', '..TTT..', '...T...', '..TTT..', '.ttttt.'],
    'pellegrinaggio': ['WW.....', 'WW..WW.', '....WW.', '.WW....', '.WW..WW', '.....WW', 'WW.....'],
    'sentieri_aperti': ['P.....P', 'PP...PP', '.PP.PP.', '..PPP..', '...P...', '...P...', '...P...'],
    'tesori_sepolti': ['R.....R', '.R...R.', '..R.R..', '...R...', '..R.R..', '.R...R.', 'R.....R'],
    'borse_piene': ['..Y.Y..', '.YyYyY.', '..ooo..', '.ooooo.', 'ooYYYoo', 'ooYYYoo', '.ooooo.'],
    # titoli (su medaglia)
    'cacciatore': ['....kkk', '.....kk', '....k.k', '...k...', '..k....', 'ek.....', 'ee.....'],
    'viaggiatore': ['...k...', '...k...', '..kkk..', 'kkkRkkk', '..kkk..', '...k...', '...k...'],
    'mercante': ['.YYYYY.', 'YeeeeeY', '.YYYYY.', 'YeeeeeY', '.YYYYY.', 'YeeeeeY', '.YYYYY.'],
    'devoto': ['...B...', '..BCB..', '..BCB..', '.BCWCB.', '.BCWCB.', '..BBB..', 'kkkkkkk'],
    'collezionista': ['...V...', '..VVV..', '...V...', '.......', 'B.....R', 'BB...RR', 'B.....R'],
    'tesoriere': ['.ooooo.', 'oeeeeeo', 'ooooooo', 'YYYkYYY', 'ooooooo', 'ooooooo', 'eeeeeee'],
    'temerario': ['.WWWWW.', 'WWWWWWW', 'WkkWkkW', 'WkkWkkW', 'WWWkWWW', '.WWWWW.', '.W.W.W.'],
    'pellegrino': ['.e...', 'eee..', '.e.o.', '.eoYo', '.e.o.', '.e...', '.e...'],
}

RELIQUIE = {
    'normali': ['ferroDiCavallo', 'quadrifoglio', 'bussolaIncrinata', 'borsaBucata', 'cornoDaCaccia', 'zannaDiLupo',
                'scarpeLeggere', 'trifoglioSecco', 'amuletoDiSale', 'lanternaDiLucciole', 'salvadanaio',
                'tesseraDelMercante', 'sacchettoDiPelle', 'monetaDimenticata', 'mappaStrappata'],
    'rare': ['coronaDiMuschio', 'spadaRunica', 'sigilloDelMercante', 'coppaDiCristallo', 'astrolabio',
             'occhioDiPietra', 'forzierePiccolo'],
    'draghi': {'fuoco': ['scagliaDiFuoco', 'cuoreDiBrace'], 'marea': ['perlaDiMarea', 'conchigliaDelleMaree'],
               'tempesta': ['piumaDiTempesta', 'occhioDelCiclone'], 'pietra': ['scudoDiPietra', 'cuoreDiGranito'],
               'gelo': ['lacrimaDiGhiaccio', 'cristalloDiGelo'], 'bosco': ['semeAntico', 'coronaDiRami'],
               'oro': ['zannaDOro', 'coronaDOro'], 'ombra': ['velloDOmbra', 'occhioDOmbra']},
}
# cornice delle reliquie dei draghi: fondo chiaro e bordo del colore del drago
DRAGO_FONDO = {'fuoco': ('Q', 'R'), 'marea': ('C', 'B'), 'tempesta': ('y', 'T'), 'pietra': ('P', 'S'),
               'gelo': ('W', 'C'), 'bosco': ('L', 'G'), 'oro': ('y', 'Y'), 'ombra': ('U', 'V')}
UI = ['forza', 'fortuna', 'astuzia', 'aggiusto', 'reliquia', 'zaino', 'scheda', 'presagio', 'titolo']
PRESAGI = ['luna_piena', 'mercato_nero', 'vento_favorevole', 'anno_di_magra', 'pellegrinaggio',
           'sentieri_aperti', 'tesori_sepolti', 'borse_piene']
TITOLI = ['cacciatore', 'viaggiatore', 'mercante', 'devoto', 'collezionista', 'tesoriere', 'temerario', 'pellegrino']

def reliquia(name):
    if name in RELIQUIE['normali']:
        fr = frame('quadro', 'P', 'p')
    elif name in RELIQUIE['rare']:
        fr = frame('quadro', 'P', 'Y')
    else:
        drago = next(d for d, l in RELIQUIE['draghi'].items() if name in l)
        fill, ring = DRAGO_FONDO[drago]
        fr = frame('quadro', fill, ring)
    return fr, symbol(S[name])

def ui(name):
    return None, symbol(S[name])

def presagio(name):
    return frame('tondo', 'v', 'V'), symbol(S[name], 'K')

def titolo(name):
    return frame('tondo', 'y', 'Y', 'e'), symbol(S[name], None)

def all_icons():
    """{gruppo: {id: (cornice, simbolo)}}"""
    out = {'reliquie': {}, 'ui': {}, 'presagi': {}, 'titoli': {}}
    names = RELIQUIE['normali'] + RELIQUIE['rare'] + [n for l in RELIQUIE['draghi'].values() for n in l]
    for n in names:
        out['reliquie'][n] = reliquia(n)
    for n in UI:
        out['ui'][n] = ui(n)
    for n in PRESAGI:
        out['presagi'][n] = presagio(n)
    for n in TITOLI:
        out['titoli'][n] = titolo(n)
    return out

def odd_check():
    """Simboli con lati pari: non si possono centrare su un pixel."""
    bad = []
    for k, rows in S.items():
        if len(rows) % 2 == 0 or len(rows[0]) % 2 == 0 or any(len(r) != len(rows[0]) for r in rows):
            bad.append((k, len(rows[0]), len(rows)))
    return bad
