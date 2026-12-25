/* Ship_It.exe: a short game about taking a ticket from the board to production.
   Every shop, ticket and bug in here is invented. */
(function () {
  'use strict';
  window.AK = window.AK || {}; AK.apps = AK.apps || {};

  var P = 'ak-tickets-';
  var BEST_KEY = 'akTicketsBest';
  var ROUNDS = 3;
  var START_HEALTH = 85;
  var WEEK_MINUTES = 7 * 24 * 60;
  var LINE_POINTS = [20, 12, 6, 0];
  var FIX_POINTS = [25, 12, 5];
  var REVIEW_POINTS = 25;
  var CHECK_POINTS = 30;
  var EFFORT = { Small: 0, Medium: 10, Large: 20 };
  var HIT = { down: 30, hurt: 20, review: 12, waiting: 4 };
  var STEPS = ['Ticket', 'Fix', 'Review', 'Staging', 'Production'];

  /* bug: index into code. fixes, review.options, staging.checks: the first entry is the right one; order is shuffled on screen.
     notes: replies for lines that look suspicious but are fine. */
  var TICKETS = [
    {
      id: 'delivery', lang: 'PHP', shop: 'a tea shop', priority: 'Low', effort: 'Small',
      title: 'No free delivery at exactly €50',
      story: 'The banner says "Free delivery on orders of €50 or more". A customer with a cart of exactly €50.00 was still charged €4.95.',
      hint: 'Something is off by a hair, right at the limit.',
      code: ['function shippingCost(float $subtotal): float', '{', '    $freeFrom = 50.00;', '    if ($subtotal > $freeFrom) {', '        return 0.00;', '    }', '    return 4.95;', '}'],
      bug: 3,
      notes: { 2: 'The limit itself is right: the banner says 50. Look at how it is used.', 6: 'The delivery price is correct. The question is who has to pay it.' },
      lineHint: 'Read each line with a cart of exactly 50.00 in mind. Which line sends it the wrong way?',
      lineWhy: '> means "more than". 50 is not more than 50, so the customer pays for delivery.',
      fixes: [
        { t: 'if ($subtotal >= $freeFrom) {', why: '>= means "this much or more", which is what the banner promises.' },
        { t: 'if ($subtotal = $freeFrom) {', why: 'A single = stores a value instead of comparing. The result counts as true, so every order would ship free.' },
        { t: 'if ($subtotal > 49) {', why: 'Now a cart of €49.50 ships free too, and the banner says 50.' }
      ],
      review: {
        q: 'Prices are decimal numbers here, and adding several items can give 49.99999999 instead of 50. How do we compare safely?',
        options: [
          { t: 'Compare whole cents: round to 5000 cents first', why: 'Whole numbers have no hidden decimals. Shops usually handle money this way.' },
          { t: 'Cut off the decimals with (int) $subtotal', why: 'Cutting 49.99999999 gives 49, so that customer still pays for delivery.' },
          { t: 'No need, decimals are always exact', why: 'Computers store most decimals as close approximations. Tiny errors add up.' }
        ],
        prod: 'Some carts added up to 49.99999999 instead of 50, and those customers paid for delivery.'
      },
      staging: {
        changed: 'the free delivery rule in the cart', touches: 'the cart and the checkout', tested: 'the cart page with €49.99, €50.00 and €50.01',
        checks: [
          { t: 'Take a cart of exactly €50.00 through the checkout', why: 'The checkout had its own copy of the old rule and still added €4.95. You fix that copy too.' },
          { t: 'Take a cart of €120.00 through the checkout', why: 'It ships free. It did before your change as well, so this tells you little.' },
          { t: 'Look at the banner on a phone', why: 'The banner looks fine, but you did not change the banner.' }
        ],
        kind: 'hurt', head: 'The checkout disagrees with the cart',
        prod: 'The cart promised free delivery, then the checkout added €4.95. It had its own copy of the old rule, and several customers gave up.'
      }
    },
    {
      id: 'quantity', lang: 'JavaScript', shop: 'a plant shop', priority: 'Medium', effort: 'Small',
      title: 'One plus one makes eleven',
      story: 'A customer has 1 cactus in the cart and presses the plus button. The cart now says 11.',
      hint: 'Is that box holding a number, or text that looks like one?',
      code: ["const input = document.querySelector('#qty');", "const plus = document.querySelector('#plus');", '', "plus.addEventListener('click', () => {", '  const next = input.value + 1;', '  input.value = next;', '  updateCart(next);', '});'],
      bug: 4,
      notes: { 5: 'This line shows the new amount, but the amount is already wrong by then. Look a little earlier.', 6: 'This passes the amount on, but it is already wrong by then. Look a little earlier.' },
      lineHint: 'Find the line where the new amount is worked out.',
      lineWhy: 'Whatever is in an input box is text. Text "1" plus 1 is glued together into "11".',
      fixes: [
        { t: 'const next = Number(input.value) + 1;', why: 'Number() turns the text into a real number first, so 1 + 1 is 2.' },
        { t: 'const next = parseInt(input.value + 1, 10);', why: 'The gluing happens inside the brackets, so this turns "11" into the number 11.' },
        { t: "const next = input.value + '1';", why: 'That glues text to text. The answer is still "11".' }
      ],
      review: {
        q: 'What if someone types "two" in the box and then presses plus?',
        options: [
          { t: 'If the result is not a whole number of 1 or more, go back to 1', why: 'The cart always ends up with an amount that makes sense.' },
          { t: 'Number("two") gives 2, so it just works', why: 'Number() does not read words. It gives NaN, "not a number".' },
          { t: 'The cart gets NaN, and that is harmless', why: 'NaN spreads: the amount, the price and the total all become NaN.' }
        ],
        prod: 'A customer typed a word in the box, and the cart total read "€NaN".'
      },
      staging: {
        changed: 'how the plus button adds up', touches: 'the cart, the stock level and the checkout', tested: 'going from 1 to 2, and typing a word',
        checks: [
          { t: 'Press plus until you pass the number in stock, then check out', why: 'The button went to 8 with only 5 in stock, and the checkout showed an error. You stop it at the stock level.' },
          { t: 'Press plus once more and see 1 become 2', why: 'It works, as it did when you tested it before.' },
          { t: 'Compare the button colour with the design', why: 'The colour is right, but you did not change it.' }
        ],
        kind: 'hurt', head: 'Orders fail at the last step',
        prod: 'Customers could ask for 8 plants when 5 were in stock. The checkout refused those orders with an error.'
      }
    },
    {
      id: 'reviews-join', lang: 'SQL', shop: 'a toy shop', priority: 'Medium', effort: 'Medium',
      title: 'New products are missing from the list',
      story: 'The product list shows how many reviews each toy has. Toys with no reviews yet do not appear at all.',
      hint: 'Two tables are being combined. What happens to a toy with no match?',
      code: ['SELECT p.id, p.name, COUNT(r.id) AS reviews', 'FROM product p', 'INNER JOIN review r ON r.product_id = p.id', 'WHERE p.is_active = 1', 'GROUP BY p.id, p.name', 'ORDER BY p.name;'],
      bug: 2,
      notes: { 3: 'This hides products that are switched off. The missing toys are switched on.', 0: 'Counting is fine here. The toys are gone before the counting starts.' },
      lineHint: 'JOIN combines two tables. Which kind of join throws away rows without a partner?',
      lineWhy: 'INNER JOIN keeps only products with at least one review. New products have none, so they vanish.',
      fixes: [
        { t: 'LEFT JOIN review r ON r.product_id = p.id', why: 'LEFT JOIN keeps every product and leaves the review side empty when there is none.' },
        { t: 'RIGHT JOIN review r ON r.product_id = p.id', why: 'RIGHT JOIN keeps every review instead of every product. The new toys are still missing.' },
        { t: 'CROSS JOIN review r', why: 'That pairs every toy with every review in the shop. All the counts would be wrong.' }
      ],
      review: {
        q: 'Could we shorten COUNT(r.id) to COUNT(*)?',
        options: [
          { t: 'No, toys with no reviews would then show 1', why: 'COUNT(*) counts rows, including the empty one LEFT JOIN adds. COUNT(r.id) skips it and gives 0.' },
          { t: 'Yes, they always give the same number', why: 'Not after a LEFT JOIN. COUNT(*) also counts the empty row, so 0 reviews becomes 1.' },
          { t: 'Yes, COUNT(*) skips empty rows', why: 'It is the other way round: COUNT(*) counts every row, COUNT(r.id) skips the empty ones.' }
        ],
        prod: 'With COUNT(*), brand new toys said "1 review" and showed nothing when customers clicked.'
      },
      staging: {
        changed: 'how the product list reads the database', touches: 'every category page, on a database with 200,000 reviews', tested: 'the right toys and counts, in a tiny test shop',
        checks: [
          { t: 'Open a category on a full-size copy of the shop and time it', why: 'It took 9 seconds. The database read all the reviews for each toy, so you add an index, which works like the one in a book.' },
          { t: 'Open a test category with three toys', why: 'Fast and correct, but almost anything is fast with three toys.' },
          { t: 'Check that the toys are in alphabetical order', why: 'They are. That part did not change.' }
        ],
        kind: 'down', mins: 20, head: 'The shop is down',
        prod: 'Each category page took 9 seconds because the reviews had no index. Requests piled up until the database stopped answering.'
      }
    },
    {
      id: 'sideways', lang: 'CSS', shop: 'a lamp shop', priority: 'Medium', effort: 'Small',
      title: 'The page slides sideways on phones',
      story: 'On a phone, only the first lamp fits on the screen. Customers must scroll sideways to see the rest.',
      hint: 'Something has a fixed width that a phone cannot fit.',
      code: ['.product-grid {', '  display: grid;', '  grid-template-columns: repeat(3, 320px);', '  gap: 16px;', '}', '.product-grid img {', '  max-width: 100%;', '}'],
      bug: 2,
      notes: { 3: 'That is only the small space between the lamps.', 6: 'This keeps pictures inside their column, which is good. How wide are the columns?', 0: 'Right block. Now find the exact line inside it.' },
      lineHint: 'A phone is about 360 pixels wide. Which line asks for much more than that?',
      lineWhy: 'Three columns of 320 pixels need 960 pixels plus gaps, on any screen.',
      fixes: [
        { t: 'grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));', why: 'The browser now fits as many columns as there is room for: one on a phone, more on a laptop.' },
        { t: 'grid-template-columns: repeat(3, 300px);', why: 'Still 900 pixels wide. A phone has about 360.' },
        { t: 'grid-template-columns: repeat(3, 100%);', why: 'Now each column is as wide as the whole screen, so the page is three screens wide.' }
      ],
      review: {
        q: 'Shall we also put overflow-x: hidden on the whole page, just in case?',
        options: [
          { t: 'No, it would cut off anything too wide instead of fixing it', why: 'The page would look tidy while customers could no longer reach what is outside it.' },
          { t: 'Yes, then nothing can ever be too wide', why: 'Things can still be too wide. They just get cut off, with no way to scroll to them.' },
          { t: 'Yes, it makes everything shrink to fit', why: 'It shrinks nothing. It hides whatever sticks out.' }
        ],
        prod: 'With the overflow hidden, the wide size table was cut off on phones and nobody could scroll to the last columns.'
      },
      staging: {
        changed: 'the width of the product columns', touches: 'every category page, on every screen size', tested: 'a phone-sized screen with short lamp names',
        checks: [
          { t: 'Open a category with very long product codes on a phone', why: 'A long code without spaces ran off the screen, and the page slid sideways again. You let long words break.' },
          { t: 'Open a category on your own wide monitor', why: 'It looks great there. It did before your change too.' },
          { t: 'Read the order confirmation email', why: 'The email is fine, but it does not use these columns.' }
        ],
        kind: 'hurt', head: 'Phones are still broken in one category',
        prod: 'A product code with no spaces ran off the screen, so one category still slid sideways on phones.'
      }
    },
    {
      id: 'escape', lang: 'PHP', shop: 'a bike shop', priority: 'High', effort: 'Medium',
      title: 'A review can run code on the page',
      story: 'Someone put HTML in a product review and the page ran it. A stranger could use this to attack other customers.',
      hint: 'Text from customers should be shown as text, never run.',
      code: ['foreach ($reviews as $review) {', "    echo '<article>';", "    echo '<h3>' . htmlspecialchars($review['title']) . '</h3>';", "    echo '<p>' . $review['text'] . '</p>';", "    echo '</article>';", '}'],
      bug: 3,
      notes: { 2: 'The title goes through htmlspecialchars(), which makes it safe to show. Is everything treated that way?' },
      lineHint: 'Two lines print something a customer wrote. Compare them.',
      lineWhy: 'The review text goes on the page exactly as written, so the browser treats any code in it as part of the shop.',
      fixes: [
        { t: "echo '<p>' . htmlspecialchars($review['text']) . '</p>';", why: 'htmlspecialchars() turns < and > into harmless characters, so code is shown instead of run.' },
        { t: "echo '<p>' . trim($review['text']) . '</p>';", why: 'trim() only removes spaces at the ends. The code still runs.' },
        { t: "echo '<p>' . strtolower($review['text']) . '</p>';", why: 'Code in small letters still runs.' }
      ],
      review: {
        q: 'Product descriptions use <b> for bold. Shop staff write them, and they are checked when saved. Run those through htmlspecialchars() too?',
        options: [
          { t: 'No, customers would see <b> as text. The check on saving covers them', why: 'Staff HTML is meant to be HTML and is already checked. Customer text is not, so it is escaped.' },
          { t: 'Yes, the browser will turn it back into bold', why: 'It will not. Customers would read the letters <b> on the page.' },
          { t: 'Yes, it changes nothing people can see', why: 'It does: bold text would turn into visible <b> tags.' }
        ],
        prod: 'Product descriptions now showed raw tags like <b>Light frame</b> instead of bold text.'
      },
      staging: {
        changed: 'how review text is shown on product pages', touches: 'reviews, which also appear on the home page', tested: 'a review with HTML in it, on the product page',
        checks: [
          { t: 'Post a review with harmless HTML and look everywhere reviews appear', why: 'The "Latest reviews" box on the home page had the same hole. You fix it there too.' },
          { t: 'Post a normal five star review', why: 'It looks fine. Friendly reviews were never the problem.' },
          { t: 'Check that reviews are sorted by date', why: 'They are, but the order did not change.' }
        ],
        kind: 'down', mins: 45, head: 'The shop is taken offline',
        prod: 'The "Latest reviews" box had the same hole. A review sent home page visitors to another site, so the shop was closed while it was cleaned up.'
      }
    },
    {
      id: 'await', lang: 'JavaScript', shop: 'a coffee shop', priority: 'High', effort: 'Large',
      title: '"Payment failed", but the card was charged',
      story: 'Every customer sees "Payment failed" at the checkout, yet the money leaves their account.',
      hint: 'The code looks at the answer before the answer has arrived.',
      code: ['async function placeOrder(cart) {', '  const payment = takePayment(cart.total);', '  if (!payment.ok) {', "    return showError('Payment failed');", '  }', '  await saveOrder(cart, payment.id);', '  showThankYou();', '}'],
      bug: 1,
      notes: { 2: 'The question is right, but it is asked too early. Why is there no answer yet?', 3: 'This is the message customers see. What sends them here?', 5: 'This line waits for its job to finish. Do they all?' },
      lineHint: 'Taking a payment takes a moment. One slow job is waited for, and one is not.',
      lineWhy: 'takePayment() needs time, and nobody waits for it. The code checks a promise of an answer, which has no "ok", so it reports a failure.',
      fixes: [
        { t: 'const payment = await takePayment(cart.total);', why: 'await pauses here until the bank has answered. Only then does the code look at the result.' },
        { t: 'const payment = takePayment(await cart.total);', why: 'This waits for the total, which was already there. The payment is still not waited for.' },
        { t: 'const payment = setTimeout(() => takePayment(cart.total), 1000);', why: 'This starts the payment a second later and hands back a timer number, not the result.' }
      ],
      review: {
        q: 'What if the connection drops while we wait for the bank?',
        options: [
          { t: 'Catch the error, say so, and check if the payment went through before a retry', why: 'The customer knows where they stand, and nobody pays twice.' },
          { t: 'Keep sending the payment again until it works', why: 'The first one may have gone through already. Then the customer pays twice.' },
          { t: 'await prevents errors, so nothing is needed', why: 'await only waits. If the call fails, the error still has to be handled.' }
        ],
        prod: 'One connection dropped during payment. The customer got no clear answer and ended up paying twice.'
      },
      staging: {
        changed: 'the checkout now waits for the bank', touches: 'the Pay button, which stays clickable during the wait', tested: 'one normal order and one refused card',
        checks: [
          { t: 'Place a test order and click Pay twice', why: 'Two clicks made two payments. You switch the button off after the first click.' },
          { t: 'Place one more normal order', why: 'It works, just as it did in your earlier test.' },
          { t: 'Proofread the thank you page', why: 'No typos, but the text did not change.' }
        ],
        kind: 'down', mins: 30, head: 'Payments are switched off',
        prod: 'During the wait, people clicked Pay again and were charged twice. Payments were turned off while the money was returned.'
      }
    },
    {
      id: 'month', lang: 'SQL', shop: 'a book shop', priority: 'Low', effort: 'Medium',
      title: 'The last day of the month has no sales',
      story: 'The March sales report is too low. Almost everything sold on 31 March is missing.',
      hint: 'What time is it at "31 March", if nobody says?',
      code: ['SELECT DATE(created_at) AS day, SUM(total) AS sales', 'FROM orders', "WHERE status = 'paid'", "  AND created_at >= '2026-03-01'", "  AND created_at <= '2026-03-31'", 'GROUP BY DATE(created_at)', 'ORDER BY day;'],
      bug: 4,
      notes: { 3: 'The start is right: it begins at midnight on 1 March. Now check the other end.', 2: 'Counting only paid orders is correct for a sales report.' },
      lineHint: 'created_at holds a date and a time. A date on its own means midnight, the very start of that day.',
      lineWhy: "'2026-03-31' means 31 March at 00:00. Everything sold later that day is left out.",
      fixes: [
        { t: "AND created_at < '2026-04-01'", why: 'Everything before 1 April counts, so all of 31 March is in.' },
        { t: "AND created_at < '2026-03-31'", why: 'This still stops at the start of 31 March.' },
        { t: "AND created_at <= '2026-03-32'", why: 'There is no 32 March, so this is not a valid date.' }
      ],
      review: {
        q: 'Order times are saved in UTC, and the shop is two hours ahead of that. Does it matter here?',
        options: [
          { t: 'Yes, start and end each day at midnight in the shop\'s own time', why: 'An order at 01:00 shop time is 23:00 the day before in UTC. Without converting, it lands on the wrong day.' },
          { t: 'No, the monthly total is the same either way', why: 'Orders just after midnight on the 1st would move to another month, so the total changes.' },
          { t: 'No, the database knows where the shop is', why: 'It only knows what it is told. It has no idea where the shop is.' }
        ],
        prod: 'Orders made just after midnight were counted on the day before, so the report did not match the shop\'s own books.'
      },
      staging: {
        changed: 'the report now ends at the first day of the next month', touches: 'the reports for all twelve months, run on the shop database', tested: 'the March report',
        checks: [
          { t: 'Run the December report', why: 'It asked for month 13 and failed. You make December roll over to January of the next year.' },
          { t: 'Run the March report again', why: 'Still correct, as it was before.' },
          { t: 'Check the font in the report', why: 'The font is fine, but it did not change.' }
        ],
        kind: 'down', mins: 25, head: 'The shop is down',
        prod: 'The December report asked for month 13, failed, and kept restarting until the database was too busy to serve the shop.'
      }
    },
    {
      id: 'brand', lang: 'PHP', shop: 'a music shop', priority: 'High', effort: 'Medium',
      title: 'Some product pages stop halfway',
      story: 'Pages for products without a brand show the name, then nothing. No price and no Buy button.',
      hint: 'What happens when you ask for the name of something that is not there?',
      code: ['// e() makes text safe to show on the page', '$brand = $product->getBrand();', '', "echo '<h1>' . e($product->getName()) . '</h1>';", "echo '<p>By ' . e($brand->getName()) . '</p>';", "echo '<p>' . e($product->getPrice()) . '</p>';", 'showBuyButton($product);'],
      bug: 4,
      notes: { 1: 'It is fine for this to come back empty: some products have no brand. Which line forgets about that?', 5: 'The price never appears because the page stops before it gets here.', 3: 'The product name does appear on the broken pages, so this line works.' },
      lineHint: 'The name shows and the price does not. What sits between them?',
      lineWhy: 'With no brand, $brand is null, which means "nothing". Asking nothing for its name is a fatal error, and the page stops.',
      fixes: [
        { t: "if ($brand !== null) { echo '<p>By ' . e($brand->getName()) . '</p>'; }", why: 'The line is only printed when there is a brand. Otherwise the page carries on.' },
        { t: "echo '<p>By ' . e($brand->getName() ?? 'Unknown') . '</p>';", why: 'Tempting, but ?? only steps in after getName() has answered. The call itself still crashes.' },
        { t: "echo '<p>By ' . e(@$brand->getName()) . '</p>';", why: 'The @ sign hides small warnings. This is a fatal error, so the page still stops.' }
      ],
      review: {
        q: 'Would it be simpler to switch off all error reporting on the live shop?',
        options: [
          { t: 'No, hide errors from customers but keep writing them to a log', why: 'Customers see no technical text, and the team still finds out what broke.' },
          { t: 'Yes, then errors no longer stop the page', why: 'A fatal error stops the page whether it is reported or not.' },
          { t: 'Yes, PHP will skip the broken lines', why: 'PHP does not skip a fatal error. The page still stops, and now nobody knows why.' }
        ],
        prod: 'With error reporting off, a small fault went unnoticed for hours because nothing was written to the log.'
      },
      staging: {
        changed: 'product pages now cope with a missing brand', touches: 'every place that shows a brand: product pages and search', tested: 'product pages with and without a brand',
        checks: [
          { t: 'Search for a product that has no brand', why: 'The search page crashed for the same reason. You fix it there too.' },
          { t: 'Open one more product that has a brand', why: 'It works. Products with a brand always did.' },
          { t: 'Check the logo at the bottom of the page', why: 'The logo is there, but nothing about it changed.' }
        ],
        kind: 'down', mins: 35, head: 'Search is down',
        prod: 'The search page asked for the brand in the same way. Any search that found a product without one crashed.'
      }
    },
    {
      id: 'hover', lang: 'CSS', shop: 'a hat shop', priority: 'Low', effort: 'Small',
      title: 'The Buy button goes blank',
      story: 'Move the mouse over the green Buy button and its text disappears. The shop has a white background.',
      hint: 'White text needs something dark behind it.',
      code: ['.btn-buy {', '  background: #0a5c2b; /* dark green */', '  color: #ffffff;      /* white */', '}', '.btn-buy:hover {', '  background: #ffffff; /* white */', '}'],
      bug: 5,
      notes: { 2: 'White text is easy to read on dark green. What is behind it when the mouse is over the button?', 4: 'Right block: :hover means "while the mouse is over it". Now the exact line inside.' },
      lineHint: 'The problem only happens with the mouse over the button. In CSS that is called :hover.',
      lineWhy: 'With the mouse over the button, the background turns white while the text stays white.',
      fixes: [
        { t: 'background: #084a22; /* darker green */', why: 'White text stays readable, and the button still reacts to the mouse.' },
        { t: 'background: #f5f5f5; /* very light grey */', why: 'White text on very light grey is still close to invisible.' },
        { t: 'background: transparent;', why: 'The white page shines through, so it is white on white again.' }
      ],
      review: {
        q: 'People who use a keyboard never hover. What do they see when they reach the button?',
        options: [
          { t: 'The same darker green, plus a clear outline with :focus-visible', why: 'Keyboard users can now see which button they are on.' },
          { t: 'The hover style, since the keyboard triggers :hover too', why: 'It does not. The keyboard gives a button focus, which has its own style.' },
          { t: 'Nothing. I removed the outline because it looked untidy', why: 'Without an outline, keyboard users cannot tell where they are on the page.' }
        ],
        prod: 'Customers who shop with a keyboard could not see when they had reached the Buy button.'
      },
      staging: {
        changed: 'one colour in the shop\'s style file', touches: 'a file that browsers keep a saved copy of for a week', tested: 'the button in a brand new browser',
        checks: [
          { t: 'Open the shop in a browser that visited it yesterday', why: 'It still used the old saved file. You give the file a new version number, so every browser fetches it.' },
          { t: 'Open the shop in another brand new browser', why: 'It works, but a new browser has no old copy to trip over.' },
          { t: 'Check the prices on the hat page', why: 'Prices are right, but a colour cannot change them.' }
        ],
        kind: 'hurt', head: 'Regular customers still see the bug',
        prod: 'Returning customers still had last week\'s style file saved, so their Buy button kept going blank.'
      }
    },
    {
      id: 'coupon', lang: 'JavaScript', shop: 'a sock shop', priority: 'Medium', effort: 'Medium',
      title: 'Any discount code works',
      story: 'Only SUMMER10 should give 10% off. A customer typed "banana" and got the discount as well.',
      hint: 'One symbol stores a value. Three of them compare.',
      code: ['function discountFor(code) {', '  let entered = code.trim().toUpperCase();', "  if (entered = 'SUMMER10') {", '    return 0.10;', '  }', '  return 0;', '}'],
      bug: 2,
      notes: { 1: 'This tidies up spaces and small letters, so " summer10 " works too. That is fine.', 3: '10% is the right discount. The question is who gets this far.' },
      lineHint: 'Follow the word "banana" through the code. Which line should have stopped it?',
      lineWhy: "A single = stores 'SUMMER10' instead of comparing with it. The result counts as true, so every code passes.",
      fixes: [
        { t: "if (entered === 'SUMMER10') {", why: '=== asks "are these the same?", and "BANANA" is not.' },
        { t: "if (entered => 'SUMMER10') {", why: 'This looks like a comparison but creates a small function, which always counts as true.' },
        { t: "if ('SUMMER10') {", why: 'Any text that is not empty counts as true, so every code still passes.' }
      ],
      review: {
        q: 'This code runs in the customer\'s browser. Can we trust it for the final price?',
        options: [
          { t: 'No, the server must check the code again before payment', why: 'People can change anything that runs in their own browser. The server has the last word.' },
          { t: 'Yes, customers cannot edit our JavaScript', why: 'They can. Every browser has developer tools for exactly that.' },
          { t: 'Yes, if we make the code hard to read', why: 'Hard to read is not hard to change. It only takes one curious person.' }
        ],
        prod: 'Someone changed the discount in their own browser and ordered socks at 99% off.'
      },
      staging: {
        changed: 'which codes give a discount', touches: 'new carts, and saved carts that already have a discount', tested: 'SUMMER10, a wrong code and no code, each in a new cart',
        checks: [
          { t: 'Open a cart saved last week with the code "banana"', why: 'It still had 10% off. You make the shop check the code again whenever a saved cart opens.' },
          { t: 'Try one more wrong code in a new cart', why: 'It is refused, just like the wrong code you tried before.' },
          { t: 'Check the sock pictures', why: 'Lovely socks, but the change has nothing to do with pictures.' }
        ],
        kind: 'hurt', head: 'Old carts keep a discount they should not have',
        prod: 'Saved carts still held discounts from made-up codes. The shop had to correct those orders and explain it to customers.'
      }
    }
  ];

  var CSS = [
    '.R{container-type:inline-size;min-height:100%;display:flex;flex-direction:column;gap:10px;padding:10px;font-size:14px}',
    '.R h3{margin:0;font-size:17px;line-height:1.25}',
    '.R h3:focus{outline:none}',
    '.R p{margin:0}',
    '.R .btn{min-height:36px}',
    '.R .btn:focus-visible{outline:2px solid #000;outline-offset:-6px}',
    '.top{display:flex;flex-direction:column;gap:6px}',
    '.scene{height:88px;padding:0;overflow:hidden;background:#9fd3ee}',
    '.scene canvas{display:block;width:100%;height:100%;image-rendering:pixelated}',
    '.meters{display:flex;gap:4px;font-size:13px}',
    '.meters .thin{white-space:nowrap}',
    '.health{flex:1;display:flex;align-items:center;gap:8px;min-width:0}',
    '.bar{flex:1;min-width:40px;height:16px;padding:2px}',
    '.fill{height:100%}',
    '.steps{display:grid;grid-template-columns:repeat(5,auto);gap:4px;list-style:none;margin:0;padding:0;font-size:12px;text-align:center}',
    '.steps li{padding:3px 2px;border:1px solid #808080;color:#404040;white-space:nowrap;overflow:hidden}',
    '.steps li.past{background:#dcdcdc;color:#000}',
    '.steps li.now{background:var(--title,#000080);border-color:var(--title,#000080);color:#fff;font-weight:700}',
    '.main{display:flex;flex-direction:column;gap:10px;max-width:860px}',
    '.board{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}',
    '.R .ticket{display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;gap:6px;padding:10px;text-align:left;background:#ffffe1;font-size:13px;line-height:1.4}',
    '.ticket b{font-size:15px;line-height:1.25}',
    '.ticket .hint{margin-top:auto;padding-top:6px;border-top:1px dotted #808080}',
    '.tags{display:flex;flex-wrap:wrap;gap:4px}',
    '.tag{padding:0 6px;border:1px solid #808080;background:#fff;font-size:12px;line-height:18px;color:#000}',
    '.tag.High{background:#a80000;border-color:#a80000;color:#fff;font-weight:700}',
    '.tag.Medium{background:#ffd400}',
    '.code{padding:4px 0}',
    '.code button,.code div{display:flex;width:100%;gap:10px;padding:0 8px;font:13px/1.4 "Lucida Console","Courier New",monospace;text-align:left;color:#000}',
    '.code button{align-items:center;min-height:32px;margin:0;border:0;background:transparent;cursor:pointer}',
    '.code button:hover{background:#d8e6ff}',
    '.code button:focus-visible{outline:2px solid var(--title,#000080);outline-offset:-2px;background:#d8e6ff}',
    '.code div{padding-top:4px;padding-bottom:4px}',
    '.code .blank{height:10px;padding:0}',
    '.num{flex:none;width:18px;text-align:right;color:#595959}',
    '.src{min-width:0;white-space:pre-wrap;overflow-wrap:anywhere}',
    '.code .no,.code .no:hover{background:#eee;color:#595959}',
    '.code .yes,.code .yes:hover{background:#d3f2cf;font-weight:700}',
    '.code .del{background:#ffe0dc}',
    '.code .add{background:#d3f2cf}',
    '.opts{display:flex;flex-direction:column;gap:6px}',
    '.R .opt{justify-content:flex-start;gap:10px;min-height:40px;padding:6px 12px;text-align:left;line-height:1.4}',
    '.opt .key{flex:none;width:20px;height:20px;border:1px solid #808080;background:#fff;color:#000;font:12px/18px Tahoma,sans-serif;text-align:center}',
    '.opt.codey .src{font-family:"Lucida Console","Courier New",monospace}',
    '.R .opt:disabled{color:#404040;cursor:default}',
    '.R .opt.yes:disabled{background:#d3f2cf;color:#000;font-weight:700}',
    '.R .opt.no:disabled{background:#dedede;text-decoration:line-through}',
    '.R .opt.chosen:disabled{text-decoration:none;background:#ffe0dc;color:#000}',
    '.note{padding:10px 12px;background:#ffffe1;border:1px solid #000;display:flex;flex-direction:column;gap:6px}',
    '.note:empty{display:none}',
    '.note .good{color:#0b5d05}',
    '.note .bad{color:#a80000}',
    '.quote{padding:10px 12px;background:#fff}',
    '.facts{margin:0;display:grid;grid-template-columns:auto 1fr;gap:4px 10px;padding:10px 12px}',
    '.facts dt{font-weight:700}',
    '.facts dd{margin:0}',
    '.row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
    '.big{font-size:40px;line-height:1}',
    '.screen{background:#000;color:#fff;padding:14px;display:flex;flex-wrap:wrap;gap:8px 28px}',
    '.screen span{display:block;font-size:12px}',
    '.result{padding:8px 12px;color:#fff;font-weight:700;font-size:16px}',
    '.result.up{background:#0b5d05}',
    '.result.hurt{background:#7a4a00}',
    '.result.down{background:#a80000}',
    '.recap{width:100%;border-collapse:collapse;background:#fff;font-size:13px}',
    '.recap th,.recap td{padding:5px 8px;border:1px solid #808080;text-align:left;vertical-align:top}',
    '.small{font-size:12px;color:#303030}',
    '.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}',
    '@container (max-width:560px){.board{grid-template-columns:1fr}.steps{font-size:11px}.meters{flex-wrap:wrap}.health{flex-basis:100%}.meters .thin:not(.health){flex:1}.recap .opt-col{display:none}}'
  ].join('\n').replace(/\.([A-Za-z][\w-]*)/g, function (m, name) {
    return name === 'btn' || name === 'thin' ? m : '.' + P + (name === 'R' ? 'root' : name);
  });

  function injectCss() {
    if (document.getElementById('ak-tickets-css')) return;
    var s = document.createElement('style');
    s.id = 'ak-tickets-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* h('div', 'a b', 'text' | [children], {attrs}): plain names get the ak-tickets- prefix, names starting with ! stay as they are. */
  function h(tag, cls, kids, attrs) {
    var n = document.createElement(tag);
    if (cls) n.className = cls.split(' ').map(function (c) { return c[0] === '!' ? c.slice(1) : P + c; }).join(' ');
    if (kids != null) (Array.isArray(kids) ? kids : [kids]).forEach(function (k) { if (k != null) n.append(k); });
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'onclick') n.addEventListener('click', attrs[k]);
      else n.setAttribute(k, attrs[k]);
    });
    return n;
  }

  function shuffle(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i];
      a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function readBest() {
    try { return Math.max(0, parseInt(localStorage.getItem(BEST_KEY), 10) || 0); } catch (e) { return 0; }
  }
  function writeBest(n) {
    try { localStorage.setItem(BEST_KEY, String(n)); } catch (e) { /* private mode: keep it for this session only */ }
  }

  function rankFor(pct) {
    if (pct >= 90) return ['Release captain', 'You looked in the right places before every release. The shop barely noticed you were there, which is the point.'];
    if (pct >= 70) return ['Trusted developer', 'Solid work. A little more care on staging and this shop never blinks.'];
    if (pct >= 45) return ['Developer in training', 'You found the bugs. The next step is asking what else a change might touch.'];
    return ['First day on the job', 'Everyone breaks something once. Now you know which checks would have caught it.'];
  }

  function mount(el, sys, args) {
    sys = sys || {};
    injectCss();

    var dead = false, shown = true, timer = 0;
    var queue = shuffle(TICKETS);
    var best = readBest();
    var g = null;       // the current game
    var deploy = null;  // {n, done} while the release bar is filling
    var shopState = 'up';

    function play(name) { try { if (sys.play) sys.play(name); } catch (e) { /* sound is optional */ } }
    function calm() {
      try { return sys.reduced ? !!sys.reduced() : matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
    }

    /* ---------- frame ---------- */
    var canvas = h('canvas', '', null, { role: 'img' });
    var fill = h('div', 'fill');
    var healthText = h('span', '', '');
    var bar = h('div', 'bar !sunken', [fill], { 'aria-hidden': 'true' });
    var uptime = h('span', '!thin', '');
    var score = h('span', '!thin', '');
    var steps = h('ol', 'steps', null, { 'aria-label': 'Steps for each ticket' });
    var main = h('div', 'main');
    var top = h('div', 'top', [
      h('div', 'scene !sunken', [canvas]),
      h('div', 'meters', [h('span', 'health !thin', [healthText, bar]), uptime, score]),
      steps
    ]);
    var root = h('div', 'root', [top, main]);
    el.appendChild(root);

    function drawMeters() {
      var hp = g ? g.health : START_HEALTH;
      healthText.textContent = 'Shop health ' + hp + '%';
      fill.style.width = hp + '%';
      var c = hp >= 60 ? '#0b7a05' : hp >= 30 ? '#b06a00' : '#a80000';
      fill.style.background = 'repeating-linear-gradient(90deg,' + c + ' 0 8px,transparent 8px 10px)';
      uptime.textContent = 'Uptime ' + uptimePct() + '%';
      uptime.title = 'Share of a seven day week the shop was open';
      score.textContent = 'Score ' + (g ? g.score : 0);
    }
    function uptimePct() {
      var pct = 100 - (g ? g.down : 0) / WEEK_MINUTES * 100;
      return pct === 100 ? '100' : pct.toFixed(2);
    }
    function drawSteps(now) {
      steps.style.display = now < 0 ? 'none' : '';
      steps.replaceChildren.apply(steps, STEPS.map(function (s, i) {
        var li = h('li', i === now ? 'now' : i < now ? 'past' : '', s);
        if (i === now) li.setAttribute('aria-current', 'step');
        return li;
      }));
    }

    /* Swap the screen. The heading takes focus so keyboard and screen reader users start at the top. */
    function show(step, kids, quiet) {
      drawMeters();
      drawSteps(step);
      main.replaceChildren.apply(main, kids.filter(Boolean));
      el.scrollTop = 0;
      if (quiet) return;
      var head = main.querySelector('h3');
      if (head) { head.tabIndex = -1; head.focus({ preventScroll: true }); }
    }

    var noteId = P + 'note-' + Math.random().toString(36).slice(2, 8);
    function noteBox() { return h('div', 'note', null, { id: noteId, role: 'status' }); }
    /* good: true, false, or null for a neutral message */
    function fillNote(box, good, head, text, next) {
      var kids = [h('p', '', [h('b', good === null ? '' : good ? 'good' : 'bad', head + ' '), text])];
      var btn = null;
      if (next) {
        btn = h('button', '!btn', next[0], { type: 'button', onclick: next[1], 'aria-describedby': noteId });
        kids.push(h('div', 'row', [btn]));
      }
      box.replaceChildren.apply(box, kids);
      if (btn) btn.focus({ preventScroll: true });
      // Scroll this window only: scrollIntoView would also move the desktop behind it.
      var over = box.getBoundingClientRect().bottom + 10 - el.getBoundingClientRect().bottom;
      if (over > 0) el.scrollTop += Math.ceil(over);
    }

    function options(list, codey, pick) {
      var wrap = h('div', 'opts');
      list.forEach(function (o, i) {
        var b = h('button', '!btn opt' + (codey ? ' codey' : ''), [
          h('span', 'key', String(i + 1), { 'aria-hidden': 'true' }), h('span', 'src', o.t)
        ], { type: 'button', 'data-key': i + 1, onclick: function () { pick(o, b, wrap); } });
        wrap.appendChild(b);
      });
      return wrap;
    }
    function mark(b, cls, word) {
      b.disabled = true;
      cls.split(' ').forEach(function (c) { b.classList.add(P + c); });
      b.appendChild(h('span', 'sr', ' (' + word + ')'));
    }
    /* first entry in the data is the right one */
    function mixed(list) {
      return shuffle(list.map(function (o, i) { return { t: o.t, why: o.why, ok: i === 0 }; }));
    }
    function codeLine(n, text, cls, mk) {
      return h('div', cls, [h('span', 'num', mk || String(n)), h('span', 'src', text)]);
    }
    function heading(kicker, text) {
      return h('div', '', [h('p', 'small', kicker), h('h3', '', text)]);
    }
    function where() { return 'Ticket ' + g.round + ' of ' + ROUNDS + ', for ' + g.t.shop + ' · ' + g.t.lang; }

    /* ---------- screens ---------- */
    function intro(quiet) {
      g = null; deploy = null; setShop('up');
      show(-1, [
        h('h3', '', 'Take three tickets from the board to production'),
        h('p', '!prose', 'Something in the shop is broken. Pick a ticket, find the bug, answer a review comment, choose what to test, then release it and see if the shop stays up.'),
        h('p', '!prose', 'You do not need to know how to code: there are hints, and every answer is explained. There is no timer.'),
        h('div', 'row', [
          h('button', '!btn', h('b', '', 'Start'), { type: 'button', 'data-key': 1, onclick: start }),
          h('span', '', best ? 'Best score: ' + best : 'About two minutes')
        ]),
        h('p', 'small', 'Keyboard: Tab or arrow keys to move, Enter to choose, number keys to pick an answer.'),
        h('p', 'small', 'The shops, tickets and bugs are made up for this game. None of them come from a real client.')
      ], quiet);
    }

    function start() {
      play('open');
      g = { round: 1, health: START_HEALTH, down: 0, score: 0, quality: 0, log: [], board: queue.splice(0, 3), t: null };
      board();
    }

    function board() {
      setShop('up');
      show(0, [
        heading('Ticket ' + g.round + ' of ' + ROUNDS, 'Pick a ticket'),
        h('p', '', 'Bigger tickets earn more. If you leave a high priority one waiting, customers keep running into it.'),
        h('div', 'board', g.board.map(function (t, i) {
          return h('button', '!btn ticket', [
            h('span', 'tags', [h('span', 'tag ' + t.priority, t.priority + ' priority'), h('span', 'tag', t.effort + ' effort'), h('span', 'tag', t.lang)]),
            h('b', '', t.title),
            h('span', '', 'For ' + t.shop),
            h('span', 'hint', 'Hint: ' + t.hint)
          ], { type: 'button', 'data-key': i + 1, onclick: function () { take(t); } });
        }))
      ]);
    }

    function take(t) {
      play('click');
      var left = g.board.filter(function (x) { return x !== t; });
      var urgent = t.priority !== 'High' && left.filter(function (x) { return x.priority === 'High'; })[0];
      if (urgent) hurt(HIT.waiting);
      g.board = left;
      g.t = t;
      g.r = { t: t, line: 0, fix: 0, lineMiss: 0, fixMiss: 0, review: false, check: false, checkName: '' };
      if (queue.length) g.board.push(queue.shift());
      findLine(urgent);
    }

    function findLine(urgent) {
      var t = g.t, r = g.r, note = noteBox(), done = false;
      var lines = t.code.map(function (src, i) {
        if (!src) return h('div', 'blank', null, { 'aria-hidden': 'true' });
        var b = h('button', '', [h('span', 'num', String(i + 1)), h('span', 'src', src)], {
          type: 'button', 'aria-label': 'Line ' + (i + 1) + ': ' + src.trim(), onclick: function () { choose(i, b); }
        });
        return b;
      });
      function choose(i, b) {
        if (done || b.getAttribute('aria-disabled')) return;
        if (i === t.bug) {
          done = true;
          r.line = LINE_POINTS[Math.min(r.lineMiss, 3)];
          b.classList.add(P + 'yes');
          lines.forEach(function (x) { if (x !== b && x.tagName === 'BUTTON') x.disabled = true; });
          b.setAttribute('aria-disabled', 'true');
          play('ding');
          fillNote(note, true, 'Found it.', t.lineWhy, ['Fix it', chooseFix]);
          return;
        }
        r.lineMiss++;
        b.classList.add(P + 'no');
        b.setAttribute('aria-disabled', 'true');
        play('click');
        var text = (t.notes && t.notes[i]) || t.lineHint;
        if (r.lineMiss >= 2) text += ' Take another look at line ' + (t.bug + 1) + '.';
        fillNote(note, null, 'Not this one.', text);
      }
      show(1, [
        heading(where(), t.title),
        h('p', '!prose', t.story),
        urgent ? h('p', 'small', 'Meanwhile, "' + urgent.title + '" is still waiting on the board. Shop health -' + HIT.waiting + '.') : null,
        h('p', '', h('b', '', 'Which line causes this? Click it.')),
        h('div', 'code !sunken', lines),
        note
      ]);
    }

    function chooseFix() {
      var t = g.t, r = g.r, note = noteBox();
      show(1, [
        heading(where(), 'Choose the fix'),
        h('p', '!prose', t.story),
        h('div', 'code !sunken', [codeLine(t.bug + 1, t.code[t.bug].trim(), 'del')]),
        h('p', '', h('b', '', 'What should this line say instead?')),
        options(mixed(t.fixes), true, function (o, b, wrap) {
          if (o.ok) {
            r.fix = FIX_POINTS[r.fixMiss];
            wrap.querySelectorAll('button').forEach(function (x) { if (x !== b) x.disabled = true; });
            mark(b, 'yes', 'right answer');
            play('ding');
            fillNote(note, true, 'That fixes it.', o.why, ['Send to code review', review]);
          } else {
            r.fixMiss++;
            mark(b, 'no', 'did not work');
            play('click');
            fillNote(note, false, 'You try it on your own computer and it does not work.', o.why + ' Pick another one.');
            var next = wrap.querySelector('button:not(:disabled)');
            if (next) next.focus({ preventScroll: true });
          }
        }),
        note
      ]);
    }

    /* One answer only: show which one was right, whatever was picked. */
    function settle(list, o, b, wrap) {
      wrap.querySelectorAll('button').forEach(function (x, i) {
        if (list[i] && list[i].ok) mark(x, 'yes', 'best answer');
        else if (x === b) mark(x, 'no chosen', 'your answer');
        else x.disabled = true;
      });
    }

    function review() {
      play('click');
      var t = g.t, r = g.r, note = noteBox(), list = mixed(t.review.options);
      show(2, [
        heading(where(), 'Code review'),
        h('p', '', 'A colleague reads your change before it goes further.'),
        h('div', 'code !sunken', [
          codeLine(0, t.code[t.bug].trim(), 'del', '-'),
          codeLine(0, t.fixes[0].t, 'add', '+')
        ]),
        h('div', 'quote !sunken', [h('b', '', 'Reviewer: '), t.review.q]),
        h('p', '', h('b', '', 'Your answer?')),
        options(list, false, function (o, b, wrap) {
          r.review = o.ok;
          settle(list, o, b, wrap);
          play(o.ok ? 'ding' : 'click');
          var next = ['Put it on staging', staging];
          if (o.ok) fillNote(note, true, 'Approved.', o.why, next);
          else fillNote(note, false, 'Not quite.', o.why + ' The reviewer was busy and approved it anyway, so this may come back in production.', next);
        }),
        note
      ]);
    }

    function staging() {
      play('click');
      var t = g.t, r = g.r, s = t.staging, note = noteBox(), list = mixed(s.checks);
      var skip = { t: 'Skip the check and release now', ok: false, skip: true };
      show(3, [
        heading(where(), 'Test it on staging'),
        h('p', '', 'Staging is a private copy of the shop. You have time for one more check.'),
        h('dl', 'facts !sunken', [
          h('dt', '', 'Changed'), h('dd', '', s.changed),
          h('dt', '', 'Touches'), h('dd', '', s.touches),
          h('dt', '', 'Tested'), h('dd', '', s.tested)
        ]),
        h('p', '', h('b', '', 'Which check is most likely to find something new?')),
        options(list.concat(skip), false, function (o, b, wrap) {
          r.check = o.ok;
          r.skipped = !!o.skip;
          wrap.querySelectorAll('button').forEach(function (x) { if (x === b) mark(x, o.ok ? 'yes' : 'no chosen', 'your choice'); else x.disabled = true; });
          play(o.ok ? 'ding' : 'click');
          var next = ['Go to production', production];
          if (o.ok) fillNote(note, true, 'Good thing you looked.', o.why, next);
          else if (o.skip) fillNote(note, null, 'Check skipped.', 'It is quicker, but nobody has looked at what else the change touches.', next);
          else fillNote(note, null, 'The check passes.', o.why, next);
        }),
        note
      ]);
    }

    function production() {
      play('click');
      var t = g.t, r = g.r;
      var doneBar = h('div', 'fill');
      doneBar.style.width = '0';
      doneBar.style.background = 'repeating-linear-gradient(90deg,var(--title,#000080) 0 10px,transparent 10px 12px)';
      var status = h('p', '', 'Real customers are in the shop right now.', { role: 'status' });
      var go = h('button', '!btn', h('b', '', 'Deploy'), {
        type: 'button', 'data-key': 1, onclick: function () {
          if (deploy) return;
          go.setAttribute('aria-disabled', 'true');
          status.textContent = 'Releasing...';
          play('click');
          if (calm()) { outcome(); return; }
          deploy = { n: 0, bar: doneBar };
          run();
        }
      });
      show(4, [
        heading(where(), 'Release to production'),
        h('dl', 'facts !sunken', [
          h('dt', '', 'Fix'), h('dd', '', t.title),
          h('dt', '', 'Review'), h('dd', '', r.review ? 'Approved, question answered' : 'Approved, with an open question'),
          h('dt', '', 'Staging'), h('dd', '', r.check ? 'Found a problem and fixed it' : r.skipped ? 'Skipped' : 'One check, nothing found')
        ]),
        status,
        h('div', 'bar !sunken', [doneBar], { 'aria-hidden': 'true', style: 'flex:none;height:20px' }),
        h('div', 'row', [go])
      ]);
    }

    function hurt(n) { g.health = Math.max(0, g.health - n); }

    function outcome() {
      deploy = null;
      var t = g.t, r = g.r, s = t.staging, clean = r.check && r.review;
      var pts = r.line + r.fix + (r.review ? REVIEW_POINTS : 0) + (r.check ? CHECK_POINTS : 0);
      var bonus = clean ? EFFORT[t.effort] : 0;
      var before = g.health;
      if (!r.check) { hurt(HIT[s.kind]); if (s.kind === 'down') g.down += s.mins; }
      if (!r.review) hurt(HIT.review);
      if (clean) g.health = Math.min(100, g.health + 5);
      g.quality += pts;
      g.score += pts + bonus;
      g.log.push({ t: t, r: r, pts: pts + bonus });

      var kind = !r.check ? s.kind : r.review ? 'up' : 'hurt';
      setShop(kind);
      play(kind === 'up' ? 'win' : kind === 'down' ? 'error' : 'ding');
      var head = !r.check ? s.head : r.review ? 'The shop stays up' : 'The shop stays up, with a complaint';
      var last = g.round >= ROUNDS;
      var diff = g.health - before;
      show(4, [
        heading(where(), 'After the release'),
        h('div', 'result ' + kind, head),
        clean ? h('p', '!prose', 'The bug is gone and nobody noticed the release. Your staging check caught the one thing that would have gone wrong.') : null,
        r.check ? null : h('p', '!prose', [h('b', '', 'What happened: '), s.prod]),
        r.check ? null : h('p', '!prose', [h('b', '', 'What would have caught it: '), s.checks[0].t + '. ' +
          (r.skipped ? 'You skipped the check, so nobody saw it before customers did.' : 'The check you ran was fine, but it did not look at the part that was at risk.')]),
        r.check ? null : h('p', '!prose', s.kind === 'down'
          ? 'You put the old version back, fix the problem and release again. The shop was affected for ' + s.mins + ' minutes.'
          : 'You release a second fix the same day.'),
        r.review ? null : h('p', '!prose', [h('b', '', 'From code review: '), t.review.prod + ' The better answer was "' + t.review.options[0].t + '".']),
        h('p', '', '+' + pts + ' points' + (bonus ? ', +' + bonus + ' for a clean ' + t.effort.toLowerCase() + ' ticket' : '') +
          '. Shop health ' + (diff > 0 ? '+' + diff : diff === 0 ? 'unchanged' : String(diff)) + '.'),
        h('div', 'row', [h('button', '!btn', last ? 'See your result' : 'Next ticket', {
          type: 'button', 'data-key': 1, onclick: function () {
            if (last) { finish(); return; }
            play('click'); g.round++; board();
          }
        })])
      ]);
    }

    function finish() {
      var total = g.score + g.health;
      var pct = Math.round((g.quality + g.health) / (ROUNDS * 100 + 100) * 100);
      var rank = rankFor(pct), record = total > best;
      if (record) { best = total; writeBest(best); }
      setShop(g.health >= 60 ? 'up' : 'hurt');
      play(pct >= 45 ? 'win' : 'lose');
      function yes(v) { return v ? 'Yes' : 'No'; }
      var rows = g.log.map(function (x) {
        return h('tr', '', [
          h('td', '', x.t.title),
          h('td', 'opt-col', x.r.lineMiss + x.r.fixMiss === 0 ? 'First try' : 'With hints'),
          h('td', '', yes(x.r.review)), h('td', '', yes(x.r.check)), h('td', '', String(x.pts))
        ]);
      });
      var played = g.log.map(function (x) { return x.t; });
      // Fresh tickets first next time; the ones just played go to the back of the line.
      queue = shuffle(g.board.concat(queue)).concat(played);
      show(-1, [
        heading('Three tickets shipped', 'Rank: ' + rank[0]),
        h('div', 'screen !sunken', [
          h('div', '', [h('b', 'big !pix', String(total)), h('span', '', 'final score')]),
          h('div', '', [h('b', 'big !pix', g.health + '%'), h('span', '', 'shop health')]),
          h('div', '', [h('b', 'big !pix', uptimePct() + '%'), h('span', '', 'uptime')])
        ]),
        h('p', '!prose', rank[1]),
        h('p', '', (record ? 'New best score.' : 'Best score: ' + best + '.') + ' The final score is your points (' + g.score + ') plus shop health (' + g.health + ').'),
        h('table', 'recap', [
          h('thead', '', h('tr', '', [
            h('th', '', 'Ticket', { scope: 'col' }), h('th', 'opt-col', 'Bug fixed', { scope: 'col' }),
            h('th', '', 'Review answered', { scope: 'col' }), h('th', '', 'Risk caught', { scope: 'col' }), h('th', '', 'Points', { scope: 'col' })
          ])),
          h('tbody', '', rows)
        ]),
        h('div', 'row', [h('button', '!btn', h('b', '', 'Play again'), { type: 'button', 'data-key': 1, onclick: start })]),
        h('p', 'small', 'The shops, tickets and bugs are made up for this game.')
      ]);
    }

    /* ---------- the street: one logical pixel is 3 screen pixels ---------- */
    var PX = 3, folk = [], ctx = null;
    try { ctx = canvas.getContext('2d'); } catch (e) { /* the game works without the picture */ }
    var SHIRTS = ['#c0392b', '#1f4fa8', '#6b2fa0', '#b8860b', '#0b7a5c', '#d0447a'];
    var SKIN = ['#f2c9a0', '#c68642', '#8d5524', '#ffdbac'];
    var HAIR = ['#2b1b0e', '#6b3e1a', '#111111', '#a55a2a'];

    function person(x) {
      function any(a) { return a[Math.floor(Math.random() * a.length)]; }
      return { x: x, shirt: any(SHIRTS), skin: any(SKIN), hair: any(HAIR), speed: 0.5 + Math.random() * 0.5, step: 0, away: false };
    }
    function door() { return canvas.width - 25; }
    function wanted() {
      var hp = g ? g.health : START_HEALTH;
      return Math.max(1, Math.round(hp / 100 * Math.min(9, canvas.width / 22)));
    }
    function sizeScene() {
      var w = Math.max(60, Math.round((canvas.parentNode.clientWidth || 600) / PX)), ht = 28;
      if (canvas.width !== w || canvas.height !== ht) { canvas.width = w; canvas.height = ht; }
      if (calm() || !folk.length) lineUp();
      drawScene();
    }
    function lineUp() {
      var n = wanted(), room = door() - 12;
      folk = [];
      for (var i = 0; i < n; i++) {
        var p = person(4 + room * (i + 0.5) / n);
        p.away = shopState === 'down' || (shopState === 'hurt' && i % 2 === 0);
        folk.push(p);
      }
    }
    function setShop(state) {
      shopState = state;
      canvas.setAttribute('aria-label', state === 'up' ? 'The shop is open and customers are walking in.'
        : state === 'down' ? 'The shop is closed and customers are walking away.' : 'The shop is open, but some customers are leaving.');
      folk.forEach(function (p, i) { p.away = state === 'down' || (state === 'hurt' && i % 2 === 0); });
      if (calm()) lineUp();
      drawScene();
    }
    function moveFolk() {
      folk = folk.filter(function (p) {
        p.x += p.away ? -p.speed * 1.4 : p.speed;
        p.step++;
        return p.away ? p.x > -6 : p.x < door() + 1;
      });
      if (folk.length < wanted() && shopState !== 'down' && Math.random() < 0.12) {
        var p = person(-5);
        folk.push(p);
      }
      if (shopState === 'hurt') folk.forEach(function (p) { if (!p.away && p.x > door() - 8 && Math.random() < 0.3) p.away = true; });
    }
    function drawScene() {
      if (!ctx) return;
      var w = canvas.width, d = door(), down = shopState === 'down';
      function r(c, x, y, ww, hh) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), y, ww, hh); }
      r(down ? '#8b98a5' : '#9fd3ee', 0, 0, w, 28);
      for (var c = 12; c < w - 50; c += 58) { r(down ? '#a9b3bd' : '#ffffff', c, 4, 11, 2); r(down ? '#a9b3bd' : '#ffffff', c + 3, 3, 5, 1); }
      r('#b9b4a8', 0, 24, w, 4);
      r('#8f8a7e', 0, 24, w, 1);
      // shop front
      var s = w - 43;
      r('#7a4a2b', s, 7, 40, 17);
      r('#9c6540', s + 1, 8, 38, 16);
      for (var i = 0; i < 10; i++) r(i % 2 ? '#ffffff' : down ? '#777777' : '#c0392b', s + i * 4, 9, 4, 3);
      r('#4a2a15', s, 5, 40, 2);
      r(down ? '#2f3440' : '#ffe9a0', s + 3, 14, 12, 7);
      r('#4a2a15', s + 8, 14, 1, 7);
      r(down ? '#2f3440' : '#3a2412', d, 14, 7, 10);
      if (!down) r('#ffe9a0', d + 1, 15, 5, 5);
      r('#ffd400', d + 5, 20, 1, 1);
      // status lamp beside the door
      r('#222222', s + 30, 14, 7, 7);
      r(down ? '#ff3b30' : shopState === 'hurt' ? '#ffb000' : '#39ff14', s + 31, 15, 5, 5);
      if (down) { r('#ffffff', s + 33, 15, 1, 3); r('#ffffff', s + 33, 19, 1, 1); }
      folk.forEach(function (p) {
        var x = Math.round(p.x), leg = Math.floor(p.step / 2) % 2;
        r(p.hair, x, 13, 4, 2);
        r(p.skin, x, 15, 4, 2);
        r('#111111', p.away ? x : x + 3, 15, 1, 1);
        r(p.shirt, x, 17, 4, 4);
        r('#26324a', x + (leg ? 0 : 1), 21, 1, 3);
        r('#26324a', x + (leg ? 3 : 2), 21, 1, 3);
        if (p.away) { r('#a80000', x + 1, 8, 1, 2); r('#a80000', x + 1, 11, 1, 1); }
      });
    }

    function tick() {
      moveFolk();
      drawScene();
      if (deploy) {
        deploy.n += 7;
        deploy.bar.style.width = Math.min(100, deploy.n) + '%';
        if (deploy.n >= 112) outcome();
      }
    }
    function run() {
      var want = !dead && shown && (!calm() || !!deploy);
      if (want && !timer) timer = setInterval(tick, 100);
      if (!want && timer) { clearInterval(timer); timer = 0; }
    }

    /* ---------- keyboard ---------- */
    function onKey(e) {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (/^[1-9]$/.test(e.key)) {
        var pick = main.querySelector('[data-key="' + e.key + '"]:not(:disabled)');
        if (pick) { e.preventDefault(); pick.click(); }
        return;
      }
      var dir = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
      if (!dir) return;
      var all = Array.prototype.slice.call(main.querySelectorAll('button:not(:disabled)'));
      if (!all.length) return;
      var at = all.indexOf(document.activeElement);
      e.preventDefault();
      all[at < 0 ? (dir > 0 ? 0 : all.length - 1) : (at + dir + all.length) % all.length].focus();
    }
    root.addEventListener('keydown', onKey);

    var ro = window.ResizeObserver ? new ResizeObserver(sizeScene) : null;
    if (ro) ro.observe(canvas.parentNode);
    intro(true);
    sizeScene();
    run();

    return {
      destroy: function () {
        dead = true;
        run();
        if (ro) ro.disconnect();
        root.removeEventListener('keydown', onKey);
        root.remove();
      },
      resize: function () { sizeScene(); },
      visible: function (v) { shown = !!v; run(); },
      focus: function () {
        if (root.contains(document.activeElement)) return;
        var b = main.querySelector('button:not(:disabled)');
        if (b) b.focus({ preventScroll: true });
      }
    };
  }

  AK.apps.tickets = {
    id: 'tickets', title: 'Ship_It.exe', short: 'Ship It',
    icon: '<rect x="1" y="5" width="14" height="10" fill="#7a4a2b"/><rect x="2" y="6" width="12" height="8" fill="#d8a066"/>' +
      '<rect x="7" y="6" width="2" height="8" fill="#f4e0b0"/><rect x="7" y="0" width="2" height="1" fill="#0b7a05"/>' +
      '<rect x="6" y="1" width="4" height="1" fill="#0b7a05"/><rect x="5" y="2" width="6" height="1" fill="#0b7a05"/><rect x="7" y="3" width="2" height="5" fill="#0b7a05"/>',
    width: 760, height: 640,
    mount: mount
  };
})();
