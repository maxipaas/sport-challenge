// Erzeugt das App-Icon: Motiv mittig auf Verlaufshintergrund.
// Aufruf: swift scripts/make-icon.swift <motiv.png> <ausgabe.png> <groesse>
import AppKit

let args = CommandLine.arguments
let src = NSImage(contentsOfFile: args[1])!
let out = args[2]
let size = CGFloat(Double(args[3])!)

let rep = NSBitmapImageRep(
  bitmapDataPlanes: nil, pixelsWide: Int(size), pixelsHigh: Int(size),
  bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
  colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
NSGraphicsContext.current!.imageInterpolation = .high

// Dunkler Blau→Pink-Verlauf wie der Kreis in der App (#2c3f7a → #6a2a5c)
let gradient = NSGradient(
  starting: NSColor(srgbRed: 0x2c / 255, green: 0x3f / 255, blue: 0x7a / 255, alpha: 1),
  ending: NSColor(srgbRed: 0x6a / 255, green: 0x2a / 255, blue: 0x5c / 255, alpha: 1))!
gradient.draw(in: NSRect(x: 0, y: 0, width: size, height: size), angle: -60)

// Motiv mit Rand, damit es auch als runde/maskierte Variante passt
let scale = size * 0.78 / max(src.size.width, src.size.height)
let w = src.size.width * scale, h = src.size.height * scale
src.draw(in: NSRect(x: (size - w) / 2, y: (size - h) / 2 - size * 0.01, width: w, height: h))

NSGraphicsContext.restoreGraphicsState()
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: out))
