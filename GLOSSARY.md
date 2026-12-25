Domain terms live in [laneway-api's glossary](https://github.com/Samwelomwenga/laneway-api/blob/main/GLOSSARY.md). This file holds UI terms only and never redefines one of those.

# Laneway UI

The web front end for Laneway, a kanban app.

## Language

**Mascot**:
Laneway's one character, a pebble creature named Cobble, shown only on screens that would otherwise be empty or blocked, never on a board with cards.
_Avoid_: Avatar, character, illustration, robot

**Expression**:
One fixed pose and mood of the mascot, such as welcoming or puzzled.
_Avoid_: State, emotion, variant

**Edge**:
A screen that would otherwise be empty or blocked, such as an empty state, onboarding, sign-in, a 404, or a full-page error. Edges get the mascot, the display type size, and copy with some cheek. The board never does.
_Avoid_: Empty page, splash, marketing page

**Split edge**:
An edge with the form on one side and a full-height panel on the other. The panel holds a headline, the mascot, and a line about the product. Only the sign-in and sign-up family of screens and the delete-account pages use it.
_Avoid_: Auth panel, hero panel, split screen

**Sign-in notice**:
The block above the sign-in form that says why the user is signing in again: their session ended, or they signed out. The browser client writes the ended case to `sessionStorage` when a refresh fails, and the notice shows it after hydration, then clears it. Changes that didn't save show after the same user signs back in, never on the sign-in page.
_Avoid_: Banner, alert, flash message

**Accept screen**:
The full page that replaces every signed-in screen when the terms changed, until the user accepts them, leaves Laneway, or signs out.
_Avoid_: Terms modal, consent screen, interstitial

**Pending deletion screen**:
The edge that replaces every signed-in screen for a user who is pending deletion, until they cancel or sign out.
_Avoid_: Leaving screen, deactivated page, grace period screen

**Tint step**:
The pale version of a label color, used for named label pills and mixed into a colored list.
_Avoid_: Background color, light variant

**Strong step**:
The saturated version of a label color, used for swatches and color covers.
_Avoid_: Dark variant, solid

**Swatch**:
How a label with no name shows: a small pill in its strong step with no text, named by its tooltip.
_Avoid_: Color bar, dot

**Grip**:
The grab handle button inside a card or list that carries the keyboard drag.
_Avoid_: Handle, drag icon

**Lime wash**:
The lime tint that fades out over a card after it moves, so you can find where it landed.
_Avoid_: Highlight, flash

**List strip**:
The sticky row of list names above the phone board. Tapping a name scrolls to that list.
_Avoid_: Tabs, dots, list nav

**Side panel**:
The one panel beside the board that ⋯ and Share open, holding the board menu and the views it drills into.
_Avoid_: Drawer, sheet, members panel

**Board menu**:
The side panel's first view, one row per board action, each opening its own view with a Back button.
_Avoid_: Dropdown, kebab menu, board settings

**Archived items**:
The board menu view that lists a board's archived lists and cards, for restore or delete.
_Avoid_: Trash, archive, bin
**Conversation**:
The column of a card's comments, with its activity entries mixed in when All is on.
_Avoid_: Chat, thread, feed
