/**
 * Extension payment flow for my-tracking.html
 */
(function () {
  "use strict";
  function getDevId() {
    var s = localStorage.getItem("app_device_id");
    if (s) return s;
    var g = "device_" + Math.random().toString(36).slice(2) + "_" + Date.now().toString(36);
    localStorage.setItem("app_device_id", g);
    return g;
  }
function showPaySection(ref, eid, en, ea, nco, bank) {
    var bname = bank.bankName || "---";
    var aname = bank.accountName || "---";
    var anum = bank.accountNumber || "---";
    var h = [
      '<div class="p-4 rounded-4 bg-light-1 mb-4 border border-warning" id="extPaySec">',
      '<h5 class="fw-700 mb-2"><i class="fa-solid fa-coins text-primary me-2"></i>Complete Extension Payment</h5>',
      '<p class="text-body-secondary text-3 mb-3">Pay below and upload your receipt.</p>',
      '<div class="row g-2 mb-3">',
      '<div class="col-md-4"><div class="p-3 rounded-3 bg-white"><span class="text-body-secondary d-block text-2">Extra Nights</span><span class="fw-700 text-4">' + en + ' night(s)</span></div></div>',
      '<div class="col-md-4"><div class="p-3 rounded-3 bg-white"><span class="text-body-secondary d-block text-2">Amount</span><span class="fw-700 text-4 text-primary">' + App.naira(ea) + '</span></div></div>',
      '<div class="col-md-4"><div class="p-3 rounded-3 bg-white"><span class="text-body-secondary d-block text-2">New Check-out</span><span class="fw-700 text-4">' + new Date(nco).toLocaleDateString("en-NG") + '</span></div></div></div>',
      '<div class="p-3 rounded-3 bg-white mb-3">',
      '<h6 class="fw-600 mb-2"><i class="fa-solid fa-building-columns me-1 text-primary"></i>Bank Details</h6>',
      '<div class="row g-2 text-3">',
      '<div class="col-md-4"><span class="text-body-secondary">Bank:</span> <span class="fw-600">' + bname + '</span></div>',
      '<div class="col-md-4"><span class="text-body-secondary">Account:</span> <span class="fw-600">' + aname + '</span></div>',
      '<div class="col-md-4"><span class="text-body-secondary">Acct No:</span> <span class="fw-600">' + anum + '</span></div></div></div>',
      '<div class="mb-3">',
      '<input type="file" id="extPfInp" class="form-control rounded-pill" accept="image/*" />',
      '<div id="extPfPrev" class="d-none mt-2"><img id="extPfPrevImg" class="img-fluid rounded-3 border" style="max-height:150px" /></div></div>',
      '<button id="extUpBtn" class="btn btn-primary rounded-pill" type="button" onclick="return extUpBtnClick(event)">Upload Receipt</button>',
      '<div id="extUpStat" class="mt-2"></div>',
      '</div>'
    ];
    $("#trackResultStep").after(h.join(""));
    // Store data as attributes on the button for the global handler
    document.getElementById("extUpBtn").setAttribute("data-ref", ref);
    document.getElementById("extUpBtn").setAttribute("data-eid", eid);
    // File preview
    $("#extPfInp").on("change", function() {
      var f = this.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function(ev) {
        $("#extPfPrevImg").attr("src", ev.target.result);
        $("#extPfPrev").removeClass("d-none");
      };
      r.readAsDataURL(f);
    });
  }

window.showExtensionPayment = function (bookingRef, extData, newCheckOut) {
    var en = extData.extraNights || 0;
    var ea = extData.extraAmount || 0;
    var eid = extData.extensionId || "";
    App.get("/settings/bank-details").done(function (br) {
      showPaySection(bookingRef, eid, en, ea, newCheckOut, br.data || {});
    }).fail(function () {
      showPaySection(bookingRef, eid, en, ea, newCheckOut, {});
    });
  };
})();

// Global click handler for inline onclick
window.extUpBtnClick = function (e) {
  if (e) { e.preventDefault(); e.stopPropagation(); }
  try {
    var btn = document.getElementById("extUpBtn");
    if (!btn) return false;
    var ref = btn.getAttribute("data-ref") || "";
    var eid = btn.getAttribute("data-eid") || "";
    var inp = document.getElementById("extPfInp");
    if (!inp || !inp.files || !inp.files[0]) {
      App.toast("Select a file first", "error");
      return false;
    }
    var file = inp.files[0];
    btn.disabled = true;
    btn.innerHTML = "Uploading...";
    var reader = new FileReader();
    reader.onload = function (ev) {
      App.post("/extensions/mark-paid", {
        bookingRef: ref,
        extensionId: eid,
        deviceId: window._extGetDeviceId ? window._extGetDeviceId() : "browser",
        image: ev.target.result,
      }).done(function (resp) {
        if (resp && resp.success) {
          var sec = document.getElementById("extPaySec");
          if (sec) sec.remove();
          var rs = document.getElementById("trackResultStep");
          if (rs) {
            rs.insertAdjacentHTML("afterend",
              '<div class="alert alert-success rounded-4 px-3 py-3 mb-0" id="extPaySuccess"><i class="fa-solid fa-circle-check me-2"></i><strong>Payment uploaded!</strong> Receipt received. Admin will confirm shortly.</div>'
            );
          }
        } else {
          btn.disabled = false;
          btn.innerHTML = "Upload Receipt";
        }
      }).fail(function () {
        btn.disabled = false;
        btn.innerHTML = "Upload Receipt";
        var st = document.getElementById("extUpStat");
        if (st) st.innerHTML = '<span class="text-danger">Upload failed. Try again.</span>';
      });
    };
    reader.onerror = function () {
      btn.disabled = false;
      btn.innerHTML = "Upload Receipt";
    };
    reader.readAsDataURL(file);
  } catch (err) {
    console.error("extUpBtnClick error:", err);
  }
  return false;
};

window._extGetDeviceId = function () {
  var s = localStorage.getItem("app_device_id");
  if (s) return s;
  var g = "device_" + Math.random().toString(36).slice(2) + "_" + Date.now().toString(36);
  localStorage.setItem("app_device_id", g);
  return g;
};