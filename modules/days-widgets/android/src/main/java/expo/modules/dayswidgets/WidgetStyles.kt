package expo.modules.dayswidgets

/*
 * The widget designs, who may use them, and how far along an item is.
 *
 * No Android APIs, so it runs in plain JVM tests. It mirrors the app's
 * src/features/widgets/widget-styles.ts and widget-progress.ts, and hasPro in
 * src/features/pro/access-policy.ts. The shared cases in
 * src/test/resources/widget-parity.json hold the two sides together.
 */

internal enum class Tier { FREE, PRO }

internal enum class WidgetStyle(
  val id: String,
  val label: String,
  val tier: Tier,
  /** One line for the gallery. */
  val description: String,
  /** Takes the Background choice; the others bring their own. */
  val usesBackground: Boolean = true,
) {
  /** The widgets from before 2.0. A widget saved without a design keeps this look. */
  LEGACY("legacy", "Original", Tier.FREE, "The widget from before: big numbers on paper."),
  CALENDAR_CLASSIC("calendar_classic", "Calendar Classic", Tier.FREE, "A tear-off page with binder rings and a coloured strip."),
  MINIMAL("minimal", "Minimal", Tier.FREE, "One big number, a thin rule and room to breathe."),
  RETRO_FLIP("retro_flip", "Retro Flip", Tier.PRO, "Split-flap tiles, one for each digit."),
  ORBIT("orbit", "Orbit", Tier.PRO, "A ring that fills as the day comes closer."),
  MEMORIES("memories", "Memories", Tier.PRO, "Your cover photo behind the count.", usesBackground = false),
  TICKET("ticket", "Ticket", Tier.PRO, "A stub with a tear line and a printed stripe.", usesBackground = false),
  DIGITAL_LCD("digital_lcd", "Digital LCD", Tier.PRO, "Segment digits on a small screen.", usesBackground = false),
  JOURNEY("journey", "Journey", Tier.PRO, "A grid of dots that fills along the way.");

  val isPro: Boolean get() = tier == Tier.PRO

  companion object {
    /** What a Pro design shows as once Pro has run out. The choice itself is kept. */
    val FALLBACK = CALENDAR_CLASSIC

    /** What a new widget starts with. */
    val DEFAULT_NEW = CALENDAR_CLASSIC

    /** Anything unknown (a newer app's design, a damaged setting) is the original look, never an error. */
    fun of(id: String?): WidgetStyle = entries.firstOrNull { it.id == id } ?: LEGACY

    /** The designs the set-up screen offers: Pro ones only once Pro is on sale. */
    fun offered(proOffered: Boolean): List<WidgetStyle> = if (proOffered) entries else entries.filter { !it.isPro }
  }
}

/** What a widget saved with [preferred] shows: the design itself, or the free fallback while Pro is off. */
internal fun effectiveStyle(preferred: WidgetStyle, pro: Boolean): WidgetStyle =
  if (!preferred.isPro || pro) preferred else WidgetStyle.FALLBACK

/** The app's last word on Pro (WidgetAccess in widget-snapshot.ts). No purchase tokens or accounts: just the verdict. */
internal data class WidgetAccess(
  /** Pro is on sale in the app that wrote it. */
  val offered: Boolean = false,
  /** "lifetime", "subscription", or null without Pro. */
  val plan: String? = null,
  /** A subscription's last check and end, in ms. */
  val checkedAt: Long? = null,
  val expiresAt: Long? = null,
) {
  companion object {
    /** Version 1 snapshots, from before Pro: nobody has it. */
    val NONE = WidgetAccess()

    /** How long a subscription that has run out keeps working while it can't be checked (OFFLINE_GRACE_MS). */
    const val OFFLINE_GRACE_MS = 72L * 60 * 60 * 1000

    /** How far the clock may be behind the last check (CLOCK_TOLERANCE_MS). */
    const val CLOCK_TOLERANCE_MS = 60L * 60 * 1000
  }
}

/** Whether [access] unlocks Pro at [now], as hasPro in access-policy.ts decides it. */
internal fun hasPro(access: WidgetAccess, now: Long): Boolean =
  when (access.plan) {
    "lifetime" -> true
    "subscription" -> {
      val checkedAt = access.checkedAt
      val expiresAt = access.expiresAt
      when {
        checkedAt == null || expiresAt == null -> false
        now < checkedAt - WidgetAccess.CLOCK_TOLERANCE_MS -> false
        else -> now < expiresAt + WidgetAccess.OFFLINE_GRACE_MS
      }
    }
    else -> false
  }

/**
 * How far along an item is, for Orbit and Journey: 0 to 1, or null when there's no
 * honest answer (the designs then show a neutral ring or grid). widgetProgress in
 * widget-progress.ts; the rules of the app's bars (waitProgress, targetProgress).
 */
internal fun progressOf(item: WidgetItem, today: Long): Double? =
  when (item.kind) {
    ItemKind.SINCE -> null
    ItemKind.ACTIVITY -> {
      val lastDone = item.lastDone
      val due = item.due
      if (lastDone == null || due == null || due - lastDone <= 0) {
        null
      } else {
        ((today - lastDone).toDouble() / (due - lastDone)).coerceIn(0.0, 1.0)
      }
    }
    ItemKind.COUNTDOWN -> {
      val next = item.dates.firstOrNull { it >= today }
      val created = item.createdOn
      if (next == null || created == null) {
        null
      } else {
        // The date before `next`: an earlier one in the list, or the last one before the snapshot.
        val previous = (item.dates + listOfNotNull(item.last)).filter { it < next }.maxOrNull()
        val start = if (previous != null && previous > created) previous else created
        val total = next - start
        if (total <= 0) {
          null
        } else {
          val progress = ((today - start).toDouble() / total).coerceIn(0.0, 1.0)
          // Nothing has passed yet on the day it was added: an empty ring says nothing.
          if (progress == 0.0) null else progress
        }
      }
    }
  }
