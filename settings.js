/*
  GO FOR LESS: SITE SETTINGS
  ==========================
  Change the words, photo and colours of the website here. You don't need to touch
  any other file.

  How to edit:
  - Only change the text between the quote marks "like this".
  - Keep the quote marks, and keep the comma at the end of each line.
  - Lines that start with // are notes for you. The website ignores them.
  - Save the file. Your change shows up the next time the page loads. On the live site
    it can take up to 10 minutes, because browsers keep a copy for a short while.

  If you make a mistake, don't worry: any setting that's blank or not valid is ignored,
  and the site uses its normal look for that setting. If this whole file breaks, the
  site still works with its normal look.
*/

window.GFL_SETTINGS = {

  // BANNER PHOTO on the home page.
  // Paste a photo link from Pexels or Unsplash (it must start with https://).
  // Example: "https://images.pexels.com/photos/37943870/pexels-photo-37943870.jpeg"
  bannerPhoto: "https://images.pexels.com/photos/37943870/pexels-photo-37943870.jpeg",

  // WHICH PART OF THE BANNER PHOTO TO SHOW, as "across down".
  // "50% 50%" is the middle. "50% 0%" shows the top, "50% 100%" the bottom.
  // "0% 50%" shows the left side, "100% 50%" the right side.
  // Example: "50% 68%" (centred, a little below the middle)
  bannerPhotoPosition: "50% 68%",

  // BIG HEADING on the banner. Keep it short so it fits on phones.
  // Example: "Explore holiday packages"
  bannerHeading: "Explore holiday packages",

  // SMALLER LINE under the heading.
  // Example: "Flights, stays and getaways from Australia, all in one calm, simple place."
  bannerText: "Flights, stays and getaways from Australia, all in one calm, simple place.",

  // COLOURS. Use a colour code that starts with # (6 characters after it).
  // You can find codes by searching "colour picker" online.
  colours: {

    // MAIN DARK colour (Lagoon): headings, text, dark buttons and the banner fade.
    // Example: "#133C3B"
    mainDark: "#133C3B",

    // ACCENT colour (Teal): icons, links, outlines and picked filter bubbles.
    // Example: "#0D9488"
    accent: "#0D9488",

    // SAVINGS PILL background (Seafoam): the "-24%" badges.
    // Example: "#2DD4BF"
    savingsPill: "#2DD4BF",

    // SAVINGS PILL TEXT: the colour of the words on the "-24%" badges.
    // Example: "#133C3B"
    savingsPillText: "#133C3B",

    // URGENT text (coral): "Ends in 3 days" when a deal ends within 7 days.
    // Example: "#C2412F"
    urgent: "#C2412F",
  },
};
