/* Color Switcher — Theme Color Picker for Your Company
================================================================= */
(function ($) {
  "use strict";

  var STORAGE_KEY = "app_theme_color";
  var CSS_ID = "theme-color";
  var CSS_PATH = "css/colors/theme-color-";

  function getSavedColor() {
    try {
      var val = localStorage.getItem(STORAGE_KEY);
      return val !== null ? parseInt(val, 10) : null;
    } catch (e) {
      return null;
    }
  }

  function saveColor(idx) {
    try { localStorage.setItem(STORAGE_KEY, idx); } catch (e) {}
  }

  function switchColor(idx) {
    $("#" + CSS_ID).remove();
    $("head").append(
      '<link rel="stylesheet" type="text/css" href="' + CSS_PATH + idx + '.css" id="' + CSS_ID + '" />'
    );
    $("#styles-switcher ul li").removeClass("active");
    $("#styles-switcher ul li[data-color='" + idx + "']").addClass("active");
    saveColor(idx);
  }

  $(function () {
    var saved = getSavedColor();
    var initial = (saved !== null) ? saved : 0;
    switchColor(initial);

    $(".switcher-toggle").on("click", function () {
      $("#styles-switcher").toggleClass("open");
    });

    $("#styles-switcher ul li").on("click", function () {
      switchColor($(this).data("color"));
    });
  });
})(jQuery);
