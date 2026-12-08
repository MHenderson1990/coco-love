import WidgetKit
import SwiftUI
import UIKit
import CoreText

extension Color {
  init(hex: String) {
    let clean = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
    var value: UInt64 = 0
    Scanner(string: clean).scanHexInt64(&value)
    self.init(
      red: Double((value >> 16) & 0xFF) / 255,
      green: Double((value >> 8) & 0xFF) / 255,
      blue: Double(value & 0xFF) / 255
    )
  }
}

// Playfair if the font file is bundled with the widget, otherwise the system serif
enum WidgetFont {
  static let hasPlayfair: Bool = {
    if let url = Bundle.main.url(forResource: "PlayfairDisplay_500Medium", withExtension: "ttf") {
      CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
    }
    return UIFont(name: "PlayfairDisplay-Medium", size: 12) != nil
  }()

  static func quote(_ size: CGFloat) -> Font {
    if hasPlayfair { return .custom("PlayfairDisplay-Medium", size: size) }
    return .system(size: size, weight: .medium, design: .serif)
  }
}

struct AffirmationEntry: TimelineEntry {
  let date: Date
  let text: String
  let isPinned: Bool
  let gradA: String
  let gradB: String
  let glow: String
  let glowAlpha: Double
}

struct Provider: TimelineProvider {
  let suiteName = "group.com.coco.houseoflove"

  func placeholder(in context: Context) -> AffirmationEntry {
    AffirmationEntry(
      date: Date(),
      text: "Your peace is a priority, not a luxury.",
      isPinned: false,
      gradA: "432175",
      gradB: "241142",
      glow: "B687FF",
      glowAlpha: 0.28
    )
  }

  func getSnapshot(in context: Context, completion: @escaping (AffirmationEntry) -> Void) {
    completion(loadEntry())
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<AffirmationEntry>) -> Void) {
    let entry = loadEntry()
    let nextUpdate = Calendar.current.date(byAdding: .hour, value: 6, to: Date())!
    completion(Timeline(entries: [entry], policy: .after(nextUpdate)))
  }

  func loadEntry() -> AffirmationEntry {
    let defaults = UserDefaults(suiteName: suiteName)
    return AffirmationEntry(
      date: Date(),
      text: defaults?.string(forKey: "widgetAffirmationText") ?? "Your peace is a priority, not a luxury.",
      isPinned: defaults?.bool(forKey: "widgetIsPinned") ?? false,
      gradA: defaults?.string(forKey: "widgetGradA") ?? "432175",
      gradB: defaults?.string(forKey: "widgetGradB") ?? "241142",
      glow: defaults?.string(forKey: "widgetGlow") ?? "B687FF",
      glowAlpha: {
        let a = defaults?.double(forKey: "widgetGlowAlpha") ?? 0
        return a > 0 ? a : 0.28
      }()
    )
  }
}

struct TodayWidgetEntryView: View {
  var entry: Provider.Entry

  @Environment(\.widgetFamily) private var family

  var body: some View {
    contentView
      .foregroundStyle(.white)
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      .containerBackground(for: .widget) {
        backgroundView
      }
  }

  private var backgroundView: some View {
    GeometryReader { geo in
      ZStack {
        LinearGradient(
          colors: [Color(hex: entry.gradA), Color(hex: entry.gradB)],
          startPoint: .topLeading,
          endPoint: .bottomTrailing
        )
        Circle()
          .fill(Color(hex: entry.glow).opacity(entry.glowAlpha))
          .frame(width: geo.size.width * 0.64, height: geo.size.width * 0.64)
          .position(x: geo.size.width * 0.86, y: geo.size.width * 0.09)
      }
    }
  }

  @ViewBuilder
  private var contentView: some View {
    switch family {
    case .systemSmall:
      smallView
    case .systemMedium:
      mediumView
    case .systemLarge:
      largeView
    default:
      smallView
    }
  }

  private var tag: some View {
    Text("✦ DAILY GEM")
      .font(.system(size: 9, weight: .bold))
      .tracking(1.2)
      .opacity(0.85)
  }

  private var pinned: some View {
    Group {
      if entry.isPinned {
        Text("PINNED")
          .font(.system(size: 9, weight: .bold))
          .opacity(0.7)
      }
    }
  }

  private var author: some View {
    Text("— Coco Love")
      .font(.system(size: 11, weight: .semibold))
      .opacity(0.86)
  }

  private var smallView: some View {
    VStack(alignment: .leading, spacing: 6) {
      tag
      Text(.init(entry.text))
        .font(WidgetFont.quote(15))
        .lineLimit(6)
        .minimumScaleFactor(0.7)
      Spacer(minLength: 0)
      pinned
    }
  }

  private var mediumView: some View {
    VStack(alignment: .leading, spacing: 8) {
      tag
      Text(.init(entry.text))
        .font(WidgetFont.quote(20))
        .lineLimit(4)
        .minimumScaleFactor(0.7)
      Spacer(minLength: 0)
      HStack {
        author
        Spacer()
        pinned
      }
    }
  }

  private var largeView: some View {
    VStack(alignment: .leading, spacing: 12) {
      tag
      Text(.init(entry.text))
        .font(WidgetFont.quote(28))
        .lineLimit(8)
        .minimumScaleFactor(0.7)
      Spacer(minLength: 0)
      HStack {
        author
        Spacer()
        pinned
      }
    }
  }
}

@main
struct TodayWidget: Widget {
  let kind: String = "TodayWidget"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: Provider()) { entry in
      TodayWidgetEntryView(entry: entry)
    }
    .configurationDisplayName("Today's Message")
    .description("Shows today's affirmation, or a pinned favorite.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
  }
}