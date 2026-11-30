/* Minimal stand-in for the Zid platform scripts, for local preview only. */
(function () {
  var variants = { "50 ml": 101, "100 ml": 102 };
  window.__cartCalls = [];
  window.__fieldEvents = 0;
  window.zid = {
    cart: {
      get: async function () { return { products: [], products_count: 0 }; },
      addProduct: async function (opts) {
        var form = document.getElementById(opts.form_id);
        var data = {};
        new FormData(form).forEach(function (v, k) { data[k] = v; });
        form.querySelectorAll(".custom-field__input").forEach(function (i) { data["field:" + i.name] = i.value; });
        window.__cartCalls.push(data);
        return { ok: true };
      }
    }
  };
  window.productOptionListItemClicked = function (event) {
    var li = event.currentTarget;
    li.parentElement.querySelectorAll(".product-options__item").forEach(function (o) { o.classList.toggle("active", o === li); });
    var size = document.querySelector('ul[index="2"] li.active');
    var id = size ? variants[size.getAttribute("value")] : 101;
    document.getElementById("product-id").value = id;
    setTimeout(function () {
      window.productOptionsChanged({ id: id, in_stock: true, is_infinite: true, quantity: 9, media: [],
        formatted_price: id === 102 ? "480 SAR" : "320 SAR", formatted_sale_price: null });
    }, 50);
  };
  window.productOptionInputChanged = function () { window.__fieldEvents++; };
})();
