/* Hospitality Shared JavaScript
============================================ */
(function ($) {
  "use strict";

  function contactValues(branding, listKey, legacyKey, type) {
    var value = branding[listKey];
    if (value === undefined) value = branding[legacyKey] ? [branding[legacyKey]] : [];
    if (!Array.isArray(value)) {
      console.error("Invalid contact list:", listKey);
      return [];
    }
    return value.filter(function (item) {
      var valid = typeof item === "string" && (type === "email"
        ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.trim())
        : /^\+?[0-9][0-9\s().-]*$/.test(item.trim()) &&
          item.replace(/\D/g, "").length >= 7 && item.replace(/\D/g, "").length <= 15);
      if (!valid) console.error("Invalid contact in", listKey);
      return valid;
    }).map(function (item) { return item.trim(); });
  }

  function contactHref(type, value) {
    if (type === "email") return "mailto:" + encodeURIComponent(value).replace(/%40/g, "@");
    if (type === "whatsapp") return "https://wa.me/" + value.replace(/\D/g, "");
    return "tel:" + value.replace(/[^0-9+]/g, "");
  }

  function renderContacts(branding) {
    var contacts = {
      phone: contactValues(branding, "contact_phones", "contact_phone", "phone"),
      email: contactValues(branding, "contact_emails", "contact_email", "email"),
      whatsapp: contactValues(branding, "contact_whatsapps", "contact_whatsapp", "whatsapp")
    };

    document.querySelectorAll("[data-contact-list]").forEach(function (container) {
      var type = container.getAttribute("data-contact-list");
      var values = contacts[type];
      if (!values) {
        console.error("Unknown contact type:", type);
        return;
      }
      container.textContent = "";
      if (!values.length) container.textContent = "Contact unavailable";
      values.forEach(function (value, index) {
        if (index) container.appendChild(document.createElement("br"));
        var link = document.createElement("a");
        link.className = "text-reset";
        link.href = contactHref(type, value);
        link.textContent = value;
        if (type === "whatsapp") {
          link.target = "_blank";
          link.rel = "noopener noreferrer";
        }
        container.appendChild(link);
      });
    });

    document.querySelectorAll("[data-footer-contacts]").forEach(function (container) {
      container.textContent = "";
      var types = [
        { key: "phone", icon: "fa-solid fa-phone-volume", color: "link-primary" },
        { key: "whatsapp", icon: "fa-brands fa-whatsapp", color: "link-primary" },
        { key: "email", icon: "fa-solid fa-envelope", color: "link-light" }
      ];
      types.forEach(function (type) {
        contacts[type.key].forEach(function (value) {
          var link = document.createElement("a");
          link.href = contactHref(type.key, value);
          link.className = "footer-contact d-flex align-items-center gap-4 mb-1 " + type.color + " link-offset-2 link-underline-opacity-0 link-underline-opacity-100-hover";
          if (type.key === "whatsapp") {
            link.target = "_blank";
            link.rel = "noopener noreferrer";
          }
          var icon = document.createElement("span");
          icon.className = "text-6";
          var glyph = document.createElement("i");
          glyph.className = type.icon;
          icon.appendChild(glyph);
          var text = document.createElement("span");
          text.className = "text-5 fw-600 lh-lg";
          text.textContent = type.key === "whatsapp" ? "WhatsApp: " + value : value;
          link.appendChild(icon);
          link.appendChild(text);
          container.appendChild(link);
        });
      });
      if (!container.childNodes.length) container.textContent = "Contact information unavailable";
    });

    document.querySelectorAll("[data-primary-phone]").forEach(function (link) {
      link.textContent = contacts.phone[0] || "Contact unavailable";
      if (contacts.phone[0]) link.href = contactHref("phone", contacts.phone[0]);
      else link.removeAttribute("href");
    });
    document.querySelectorAll(".whatsapp-float").forEach(function (link) {
      link.hidden = !contacts.whatsapp.length;
      if (contacts.whatsapp.length) link.href = contactHref("whatsapp", contacts.whatsapp[0]);
      else link.removeAttribute("href");
    });
    return contacts;
  }

  // API Base URL — prefer explicit override, fall back to localhost for dev,
  // otherwise use the `api.` subdomain of the current host (produces
  // https://api.example.com when serving from example.com). This avoids
  // hard-coded execute-api hostnames and keeps CSP-friendly custom-domain calls.
  //
  // ── Dev / preview hosting ──────────────────────────────────────
  // Any *.onrender.com or *.vercel.app host has no `api.` subdomain, so set
  // DEV_API_BASE to the dev API URL (see RENDER.md). Leave it as "" for
  // production — the api.<domain> detection below then applies.
  var DEV_API_BASE = "https://hospitality-api-dev.onrender.com/prod";

  var API_BASE =
    window.APP_API ||
    (function () {
      var host = window.location.hostname || "";
      if (DEV_API_BASE && (host.endsWith(".onrender.com") || host.endsWith(".vercel.app")))
        return DEV_API_BASE;
      if (host === "localhost" || host === "127.0.0.1")
        return "http://localhost:3000";
      var proto = window.location.protocol === "http:" ? "http:" : "https:";
      // If already on an `api.` host, use it directly
      if (host.startsWith("api.")) return proto + "//" + host;
      // Otherwise, use api.<current-host>
      return proto + "//" + "api." + host;
    })();

  window.App = {
    apiBase: API_BASE,

    // Format Naira
    naira: function (amount) {
      return "\u20a6" + Number(amount || 0).toLocaleString("en-NG");
    },

    // Safe JSON GET
    get: function (path) {
      return $.getJSON(API_BASE + path);
    },

    // Safe JSON POST
    post: function (path, data, headers) {
      return $.ajax({
        url: API_BASE + path,
        method: "POST",
        contentType: "application/json",
        data: JSON.stringify(data || {}),
        headers: headers || {},
      });
    },

    // Get URL query params
    getParams: function () {
      var params = {};
      window.location.search.replace(
        /[?&]+([^=&]+)=([^&]*)/gi,
        function (m, key, value) {
          params[key] = decodeURIComponent(value);
        },
      );
      return params;
    },

    // Show toast notification
    toast: function (message, type) {
      var colors = { success: "#155724", error: "#721c24", info: "#004085" };
      var bg = { success: "#d4edda", error: "#f8d7da", info: "#cce5ff" };
      $("body").append(
        '<div class="app-toast" style="position:fixed;top:20px;right:20px;z-index:99999;background:' +
          bg[type || "info"] +
          ";color:" +
          colors[type || "info"] +
          ';padding:14px 22px;border-radius:12px;box-shadow:0 4px 20px rgba(0,0,0,0.15);font-weight:500;max-width:340px;">' +
          message +
          "</div>",
      );
      setTimeout(function () {
        $(".app-toast").fadeOut(500, function () {
          $(this).remove();
        });
      }, 5000);
    },

    // Initialize date range pickers
    initDateRange: function (selector, opts) {
      $(selector).daterangepicker(
        $.extend(
          {
            autoUpdateInput: false,
            minDate: new Date(),
            locale: { format: "DD/MM/YYYY", cancelLabel: "Clear" },
          },
          opts || {},
        ),
      );
      $(selector).on("apply.daterangepicker", function (ev, picker) {
        $(this).val(
          picker.startDate.format("DD/MM/YYYY") +
            " - " +
            picker.endDate.format("DD/MM/YYYY"),
        );
        $(this).trigger("change");
      });
      $(selector).on("cancel.daterangepicker", function () {
        $(this).val("").trigger("change");
      });
    },

    // Status badge helper
    statusBadge: function (status) {
      var cls = String(status || "").toLowerCase();
      return (
        '<span class="status-badge ' +
        cls +
        '">' +
        (status || "Unknown") +
        "</span>"
      );
    },

    // Load social media links from settings
    loadSocialLinks: function () {
      var self = this;
      self.get("/settings/social")
        .done(function (res) {
          if (!res.success || !res.data) return;
          var data = res.data;
          console.log("Social links loaded:", data);
          var fb = data.facebook || "";
          var ig = data.instagram || "";
          var wa = typeof data.whatsapp === "string" ? data.whatsapp.replace(/[^0-9]/g, "") : "";
          if (fb) {
            if (fb.indexOf("//") === -1 && fb.indexOf("http") !== 0) fb = "https://" + fb.replace(/^\/+/, "");
          } else {
            fb = "https://facebook.com";
          }
          if (ig) {
            ig = ig.replace(/^@/, "").trim();
            if (ig.indexOf("//") === -1 && ig.indexOf("http") !== 0) ig = "https://" + ig.replace(/^\/+/, "");
          } else {
            ig = "https://instagram.com";
          }
          var newHtml =
            '<ul class="social-icons social-icons-light">' +
            '<li><a data-bs-toggle="tooltip" href="' + fb + '" target="_blank" title="Facebook"><i class="fa-brands fa-facebook-f"></i></a></li>' +
            '<li><a data-bs-toggle="tooltip" href="' + ig + '" target="_blank" title="Instagram"><i class="fa-brands fa-instagram"></i></a></li>' +
            (wa ? '<li><a data-bs-toggle="tooltip" href="https://wa.me/' + wa + '" target="_blank" rel="noopener noreferrer" title="WhatsApp"><i class="fa-brands fa-whatsapp"></i></a></li>' : '') +
            "</ul>";
          // Replace all social-icons containers
          document.querySelectorAll(".social-icons.social-icons-light").forEach(function (el) {
            el.outerHTML = newHtml;
          });
          console.log("Social icons replaced with:", newHtml);
        });
    },
// ── Branding loader ──────────────────────────────────────
    loadBranding: function () {
      var self = this;
      return self.get("/branding")
        .done(function (res) {
          if (!res.success || !res.data || !res.data.branding) return;
          var b = res.data.branding;
          var isHomePage = /(^|\/)(index\.html)?$/.test(window.location.pathname);

          // Update document title
          var titleEl = document.querySelector("title");
          if (titleEl && isHomePage && b.site_description) {
            titleEl.textContent = b.site_description;
          } else if (titleEl && b.site_name) {
            var current = titleEl.textContent || "";
            if (current.indexOf("Your Company") !== -1 || current.indexOf("MicFatos") !== -1) {
              titleEl.textContent = current.replace(/Your Company|MicFatos/g, b.site_name);
            }
          }

          // Update meta description
          var metaDesc = document.querySelector('meta[name="description"]');
          if (metaDesc && b.site_description) {
            metaDesc.setAttribute("content", b.site_description);
          }

          // Update OG tags
          var ogTitle = document.querySelector('meta[property="og:title"]');
          if (ogTitle && b.site_name) {
            if (isHomePage && b.site_description) {
              ogTitle.setAttribute("content", b.site_description);
            } else {
              var ot = ogTitle.getAttribute("content") || "";
              if (ot.indexOf("Your Company") !== -1 || ot.indexOf("MicFatos") !== -1) {
                ogTitle.setAttribute("content", ot.replace(/Your Company|MicFatos/g, b.site_name));
              }
            }
          }

          // The API returns absolute remote image URLs after an admin upload.
          if (b.site_logo) {
            document.querySelectorAll('.logo img, img[src*="logo-lg"]').forEach(function (img) {
              var source = img.getAttribute("src") || "";
              if (source.indexOf("logo-light") !== -1) return;
              img.src = b.site_logo;
              if (b.site_name) img.alt = b.site_name;
            });
          }
          if (b.site_logo_light) {
            document.querySelectorAll('img[src*="logo-light"]').forEach(function (img) {
              img.src = b.site_logo_light;
              if (b.site_name) img.alt = b.site_name;
            });
          }

          if (b.site_favicon) {
            document.querySelectorAll('link[rel~="icon"]').forEach(function (icon) {
              icon.href = b.site_favicon;
            });
          }
          if (b.loader_image) {
            document.querySelectorAll(".preloader img").forEach(function (img) {
              img.src = b.loader_image;
            });
          }

          var address = typeof b.contact_address === "string" ? b.contact_address.trim() : "";
          var city = typeof b.contact_city === "string" ? b.contact_city.trim() : "";
          var state = typeof b.contact_state === "string" ? b.contact_state.trim() : "";
          var country = typeof b.contact_country === "string" ? b.contact_country.trim() : "";
          var contacts = renderContacts(b);
          if (address) {
            document.querySelectorAll("[data-contact-address]").forEach(function (el) {
              el.textContent = address;
            });
            document.querySelectorAll("[data-address-prefix]").forEach(function (el) {
              el.hidden = false;
            });
            document.querySelectorAll("[data-address-map]").forEach(function (el) {
              var iframe = el.querySelector("iframe");
              if (iframe) {
                var mapQuery = [address, city, state, country].filter(Boolean).join(", ");
                iframe.src = "https://maps.google.com/maps?q=" + encodeURIComponent(mapQuery) + "&output=embed";
                el.hidden = false;
              }
            });
          }
          if (city) {
            document.querySelectorAll("[data-contact-city]").forEach(function (el) {
              el.textContent = city;
            });
          }
          if (state) {
            document.querySelectorAll("[data-contact-state]").forEach(function (el) {
              el.textContent = state;
            });
          }
          if (country) {
            document.querySelectorAll("[data-contact-country]").forEach(function (el) {
              el.textContent = country;
            });
          }

          // Replace hardcoded location tokens with live DB values
          if (city || state) {
            function swapLocation(text) {
              if (city) text = text.replace(/\bIsolo\b/g, city);
              if (state) text = text.replace(/\bLagos\b/g, state);
              return text;
            }
            // <title>
            var titleEl2 = document.querySelector("title");
            if (titleEl2) titleEl2.textContent = swapLocation(titleEl2.textContent);
            // <meta name="description"> and all <meta property="og:*">
            document.querySelectorAll('meta[name="description"], meta[property^="og:"]').forEach(function (m) {
              var attr = m.hasAttribute("content") ? "content" : null;
              if (attr) m.setAttribute(attr, swapLocation(m.getAttribute(attr)));
            });
            // Visible body elements tagged with data-location
            document.querySelectorAll("[data-location]").forEach(function (el) {
              el.textContent = swapLocation(el.textContent);
            });
            // JSON-LD structured data blocks
            document.querySelectorAll('script[type="application/ld+json"]').forEach(function (el) {
              el.textContent = swapLocation(el.textContent);
            });
          }
          document.querySelectorAll("script[data-branding-address]").forEach(function (el) {
            try {
              var data = JSON.parse(el.textContent);
              var business = data.mainEntity || data;
              if (address) business.address = {
                "@type": "PostalAddress",
                streetAddress: address,
                addressLocality: city || undefined,
                addressRegion: state || undefined,
                addressCountry: country || undefined,
              };
              else delete business.address;
              if (contacts.phone.length) business.telephone = contacts.phone;
              else delete business.telephone;
              if (contacts.email.length) business.email = contacts.email;
              else delete business.email;
              el.textContent = JSON.stringify(data);
            } catch (err) {
              console.error("Could not update structured contact information:", err);
            }
          });

          // Update copyright
          var currentYear = new Date().getFullYear().toString();
          if (b.footer_copyright) {
            var copyrightHtml = b.footer_copyright.replace(/\b20\d{2}\b/, currentYear);
            document.querySelectorAll(".footer-copyright, [class*='copyright']").forEach(function (el) {
              var p = el.querySelector("p");
              if (p) p.innerHTML = copyrightHtml;
            });
          } else {
            document.querySelectorAll("[data-copyright-year]").forEach(function (el) {
              el.textContent = currentYear;
            });
          }

          // Set CSS custom properties for brand colors
          if (b.primary_color) {
            document.documentElement.style.setProperty("--primary-color", b.primary_color);
          }
          if (b.secondary_color) {
            document.documentElement.style.setProperty("--secondary-color", b.secondary_color);
          }

          // The branding hero image belongs only to the homepage's main hero.
          if (b.hero_image && isHomePage) {
            var heroBackground = document.querySelector("#content > .hero-wrap > .hero-bg");
            if (heroBackground) {
              heroBackground.style.backgroundImage = "url('" + b.hero_image + "')";
              heroBackground.setAttribute("data-branding-hero", "true");
            }
          }

          var pageHeroSettings = {
            "about.html": "about_hero_image",
            "flats.html": "flats_hero_image",
            "flat-details.html": "flat_details_hero_image",
            "gallery.html": "gallery_hero_image",
            "facilities.html": "facilities_hero_image",
            "services.html": "services_hero_image",
            "testimonials.html": "testimonials_hero_image",
            "faqs.html": "faqs_hero_image",
            "contact.html": "contact_hero_image",
            "booking.html": "booking_hero_image",
            "my-tracking.html": "tracking_hero_image"
          };
          var pageName = window.location.pathname.split("/").pop() || "";
          var pageHeroImage = b[pageHeroSettings[pageName]];
          if (pageHeroImage) {
            var pageHeroBackground = document.querySelector(".page-header.hero-wrap > .hero-bg");
            if (pageHeroBackground) {
              pageHeroBackground.style.backgroundImage = "url('" + pageHeroImage + "')";
              pageHeroBackground.setAttribute("data-branding-hero", "true");
            }
          }

          if (b.about_image) {
            document.querySelectorAll('img[src*="images/about.jpg"], .jarallax-img-about, .about-img-frame img').forEach(function (img) {
              img.src = b.about_image;
              if (b.site_name) img.alt = "About " + b.site_name;
            });
          }

          console.log("Branding loaded:", b.site_name);
        })
        .fail(function () {
          console.log("Branding endpoint not available, using defaults");
        });
    },

    // ── Load editable content from DB ──────────────────────────────
    // Elements with data-content-title="pageId.section" get filled with the
    // content item's title. Elements with data-content-key="pageId.section.key"
    // get filled with body.key. Data is stored via admin Content Management.
    loadContent: function () {
      var self = this;
      self.get("/content")
        .done(function (res) {
          if (!res.success || !res.data) return;
          var items = res.data.content || res.data.sections || res.data;
          if (!Array.isArray(items)) return;
          items.forEach(function (item) {
            var ps = (item.pageId || "global") + "." + (item.section || "default");
            if (item.title) {
              document.querySelectorAll('[data-content-title="' + ps + '"]')
                .forEach(function (el) { el.textContent = item.title; });
            }
            if (item.body && typeof item.body === "object") {
              Object.keys(item.body).forEach(function (key) {
                var val = item.body[key];
                if (typeof val !== "string") return;
                document.querySelectorAll('[data-content-key="' + ps + "." + key + '"]')
                  .forEach(function (el) { el.textContent = val; });
              });
            }
          });
        })
        .fail(function () {
          console.log("Content endpoint not available, using defaults");
        });
    },
  };
})(jQuery);

// Auto-load branding, social links, and editable content on page load
$(function () {
  document.querySelectorAll("[data-copyright-year]").forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });
  if (typeof App !== "undefined") {
    window.hospitalityBrandingReady = App.loadBranding();
    App.loadContent();
    if (App.loadSocialLinks) {
      App.loadSocialLinks();
    }
  }
});

