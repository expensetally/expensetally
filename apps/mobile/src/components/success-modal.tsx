/**
 * SuccessModal — scalloped lime seal + cove-notch sheet (react-native-svg + RN Modal).
 * Source: Design System lines 576–598.
 *
 * Anatomy (reproduced pixel-for-pixel from the source):
 *  - Tinted powder-blue scrim (source: #C5E9F0 backdrop).
 *  - 44px white close circle centered on the sheet top edge, nesting in the cove.
 *  - White sheet 272×430 drawn as an SVG <Path> so the TOP EDGE has the exact
 *    clip-path cove: flat top → 9px convex lips → 25px concave cove hugging the
 *    close button → 22px rounded corners (source line 578 clip-path). A plain RN
 *    View cannot clip to this shape, so the card background is an SVG path.
 *  - SVG seal (150×150, viewBox 0 0 120 120): sparkle dots (filled + stroke),
 *    pale-lime halo (rotated 20° / scaled 1.34), scalloped lime seal, black check.
 *  - Title Heading-02 24/600; body 14/#8A8A82; full-width charcoal Done pill.
 */

import { Modal, View, Text, Pressable, StyleSheet } from 'react-native'
import Svg, { Path, Circle, G } from 'react-native-svg'
import { theme } from '../lib/theme'
import { Button } from './ui/button'
import { Icon } from './ui/icon'

interface SuccessModalProps {
  visible: boolean
  title: string
  body: string
  onDone: () => void
  onClose?: () => void
}

// ── Card geometry (source line 578) ───────────────────────────────────────────
// The sheet is a fixed 272×430 shape so the SVG path maps 1:1 with zero
// distortion (a scaled/stretched cove would warp the lips + corner radii).
const CARD_W = 272
const CARD_H = 430
// clip-path: path(...) from source line 578 — flat top with two 9px convex lips
// framing a 25px concave cove, then 22px rounded corners all round.
const CARD_PATH =
  'M22,0 L104,0 A9 9 0 0 1 113,6 A25 25 0 0 0 159,6 A9 9 0 0 1 168,0 L250,0 ' +
  'Q272,0 272,22 L272,408 Q272,430 250,430 L22,430 Q0,430 0,408 L0,22 Q0,0 22,0 Z'

// ── Seal SVG (source lines 580–593) ──────────────────────────────────────────
// ViewBox 0 0 120 120 rendered at 150×150 (overflow visible so sparkles at
// negative / >120 coords still paint).
const SEAL_PATH =
  'M106,60 A21 21 0 0 1 99.8,37 A21 21 0 0 1 83,20.2 A21 21 0 0 1 60,14 A21 21 0 0 1 37,20.2 A21 21 0 0 1 20.2,37 A21 21 0 0 1 14,60 A21 21 0 0 1 20.2,83 A21 21 0 0 1 37,99.8 A21 21 0 0 1 60,106 A21 21 0 0 1 83,99.8 A21 21 0 0 1 99.8,83 A21 21 0 0 1 106,60 Z'
const CHECK_PATH = 'M47,61 L56,71 L75,48'

function SealGraphic() {
  return (
    <Svg width={150} height={150} viewBox="0 0 120 120">
      {/* Sparkle dots (source lines 581–589) */}
      <Circle cx={60}  cy={-4}  r={3}   fill={theme.sealMid} />
      <Circle cx={16}  cy={24}  r={4}   fill={theme.sealPale} />
      <Circle cx={-4}  cy={66}  r={3}   fill={theme.sealMid} />
      <Circle cx={24}  cy={108} r={3}   fill={theme.sealPale} />
      <Circle cx={104} cy={18}  r={4}   fill={theme.sealPale} />
      <Circle cx={122} cy={60}  r={3}   fill={theme.sealMid} />
      <Circle cx={100} cy={104} r={2.5} fill={theme.sealMid} />
      <Circle cx={8}   cy={46}  r={3}   fill="none" stroke={theme.sealMid} strokeWidth={1.5} />
      <Circle cx={112} cy={90}  r={3}   fill="none" stroke={theme.sealMid} strokeWidth={1.5} />
      {/* Pale-lime halo — same scallop rotated 20° / scaled 1.34 (source line 590; static, RN has no CSS pulse) */}
      <G transform="translate(60,60) rotate(20) scale(1.34) translate(-60,-60)">
        <Path d={SEAL_PATH} fill={theme.sealPale} />
      </G>
      {/* Scalloped lime seal (source line 591) */}
      <Path d={SEAL_PATH} fill={theme.accent} />
      {/* Black check (source line 592) */}
      <Path d={CHECK_PATH} fill="none" stroke={theme.ink} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  )
}

// ── Component ─────────────────────────────────────────────────────────────────
export function SuccessModal({ visible, title, body, onDone, onClose }: SuccessModalProps) {
  const handleClose = onClose ?? onDone

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent accessibilityViewIsModal>
      <View style={styles.scrim}>
        {/* Wrap holds the overhanging close circle + the card offset below it. */}
        <View style={styles.wrap}>
          {/* Card: SVG cove-notch background + overlaid content, pushed down so the
              close circle overhangs above it and nests into the cove. */}
          <View style={styles.cardRegion}>
            <Svg style={StyleSheet.absoluteFill} width={CARD_W} height={CARD_H} viewBox={`0 0 ${CARD_W} ${CARD_H}`}>
              <Path d={CARD_PATH} fill={theme.surface} />
            </Svg>

            {/* Content (source padding 46 top · 22 sides · 22 bottom) */}
            <View style={styles.content}>
              <View style={styles.sealWrap}>
                <SealGraphic />
              </View>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.body}>{body}</Text>
              <View style={styles.spacer} />
              <Button onPress={onDone} variant="primary" fullWidth accessibilityLabel="Done">
                Done
              </Button>
            </View>
          </View>

          {/* 44px white close circle — floats above the card top, its lower half
              cradled by the cove (source: container top:2, card starts +28). */}
          <Pressable
            style={styles.closeCircle}
            onPress={handleClose}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <Icon name="x" size={18} color={theme.ink} />
          </Pressable>
        </View>
      </View>
    </Modal>
  )
}

// Vertical overhang of the close circle above the card top (source: card sits
// 28px below the container top where the top:2 close circle lives).
const OVERHANG = 28

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(197,233,240,0.85)', // powderBlue backdrop at ~85% (source line 576)
    alignItems: 'center',
    justifyContent: 'center',
  },
  wrap: {
    width: CARD_W,
    alignItems: 'center',
  },
  cardRegion: {
    width: CARD_W,
    height: CARD_H,
    marginTop: OVERHANG, // leave room above for the overhanging close circle
  },
  closeCircle: {
    position: 'absolute',
    top: 0, // top of the wrap → overhangs the card top by OVERHANG px
    left: (CARD_W - 44) / 2,
    zIndex: 3,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.surface,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: theme.ink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  content: {
    ...StyleSheet.absoluteFillObject,
    paddingTop: 46,
    paddingHorizontal: 22,
    paddingBottom: 22,
    alignItems: 'center',
  },
  sealWrap: {
    width: 150,
    height: 150,
    marginBottom: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: theme.font.semibold, // Heading-02 24/600 (source line 595)
    fontSize: 24,
    // No letterSpacing — source line 595 specifies none
    color: theme.ink,
    textAlign: 'center',
  },
  body: {
    fontFamily: theme.font.regular, // 14/#8A8A82/lh1.5 (source line 596)
    fontSize: 14,
    lineHeight: 21,
    color: theme.mutedDecorative,
    textAlign: 'center',
    marginTop: 8,
  },
  spacer: {
    flex: 1, // pushes the Done pill to the base (source: margin-top:auto)
  },
})
