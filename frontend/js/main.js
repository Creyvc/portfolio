    (function(){
      const timeEl = document.getElementById('bkk-time');
      if (!timeEl) return;
      function updateClock(){
        const formatted = new Intl.DateTimeFormat('en-US', {
          timeZone: 'Asia/Bangkok',
          hour: 'numeric',
          minute: '2-digit',
          second: '2-digit',
          hour12: true
        }).format(new Date());
        const text = 'BKK[TH] ' + formatted;
        // the header scramble (below) keeps the time as letters it can churn
        if (timeEl._setTime) timeEl._setTime(text);
        else timeEl.textContent = text;
      }
      updateClock();
      setInterval(updateClock, 1000);
    })();

    (function(){
      function easeInOutCubic(t){
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      }

      function smoothScrollTo(targetY, duration){
        const startY = window.scrollY;
        const distance = targetY - startY;
        const startTime = performance.now();

        function step(now){
          const elapsed = now - startTime;
          const progress = Math.min(elapsed / duration, 1);
          window.scrollTo(0, startY + distance * easeInOutCubic(progress));
          if (progress < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      }

      document.querySelectorAll('a[href^="#"]').forEach(link => {
        const href = link.getAttribute('href');
        if (href.length < 2) return;
        link.addEventListener('click', (e) => {
          const target = document.querySelector(href);
          if (!target) return;
          e.preventDefault();
          smoothScrollTo(target.getBoundingClientRect().top + window.scrollY, 900);
        });
      });
    })();


    // ===== Contact boxes: one driver for every scroll-linked effect =====
    // Six things move as the boxes are swiped: the shrink class, the progress
    // ticks, the X glyph, the LinkedIn letters, the EMAIL word, and the info
    // circle with its letter-by-letter colour flip. Each of those used to attach
    // its own scroll listener and its own rAF throttle, so a single scroll event
    // queued five separate callbacks — and because each one wrote styles before
    // the next one read geometry, the browser was forced to recompute layout
    // between them, several times over per frame. On a fast desktop that is
    // invisible; on a slower machine it is exactly the stutter you feel under
    // your finger, and it got worse with every effect added.
    //
    // They are registered here instead as read/write pairs and run in one pass:
    // every measurement happens first, then every style change. Layout is
    // computed once a frame however many effects are attached.
    const contactScroller = document.querySelector('.contact-boxes');
    const contactEffects = [];
    const contactFrame = {};
    let contactTicking = false;
    let contactStatic = null;
    let contactSettleTimer = null;
    let captureContactSettled = null;

    function contactAdd(effect){ contactEffects.push(effect); }

    // --box-w and the column gap only move with the viewport or the root font
    // size, so they are measured once and kept. Three of the effects were
    // re-deriving them every frame, two getComputedStyle calls at a time.
    function contactStatics(){
      if (contactStatic) return contactStatic;
      const cs = getComputedStyle(contactScroller);
      contactStatic = {
        boxW: refBoxWidth(),
        gap: parseFloat(cs.columnGap || cs.gap) || 24
      };
      return contactStatic;
    }

    function contactRun(){
      contactTicking = false;
      if (!contactScroller) return;
      const f = contactFrame, s = contactStatics();
      // the handful of measurements every effect shares, taken once
      f.scrollLeft = contactScroller.scrollLeft;
      f.clientWidth = contactScroller.clientWidth;
      f.rect = contactScroller.getBoundingClientRect();
      f.boxW = s.boxW;
      f.gap = s.gap;
      for (let i = 0; i < contactEffects.length; i++) contactEffects[i].read(f);
      for (let i = 0; i < contactEffects.length; i++) contactEffects[i].write(f);
    }

    function contactRequest(){
      if (contactTicking || !contactScroller) return;
      contactTicking = true;
      requestAnimationFrame(contactRun);
    }

    // the boxes shrink over 0.4s when .is-scrolled flips, and the effects are
    // scroll-driven — so if the swipe has already stopped (exactly what happens
    // when you come to rest back on the info box) nothing recomputed until the
    // transition ended and the artwork snapped into place instead of following
    function contactTrackResize(){
      let until = 0, running = false;
      function loop(now){
        contactRun();
        if (now < until) requestAnimationFrame(loop);
        else running = false;
      }
      contactScroller.addEventListener('transitionstart', function(e){
        if (e.propertyName !== 'width') return;
        until = performance.now() + 500;      // a little past the 0.4s transition
        if (!running){ running = true; requestAnimationFrame(loop); }
      });
    }

    // The boxes' full-size width, straight from the --box-w custom property, so
    // scroll-driven effects can divide by a number that does not change while the
    // boxes are mid-shrink. Read live so it still tracks a root font-size change.
    function refBoxWidth(){
      const el = document.querySelector('.contact-boxes');
      if (!el) return 0;
      const raw = getComputedStyle(el).getPropertyValue('--box-w').trim();
      const n = parseFloat(raw);
      if (!raw.endsWith('rem')) return n || 0;
      return n * parseFloat(getComputedStyle(document.documentElement).fontSize);
    }

    // ---- shrink the boxes once the swipe is under way ----
    (function(){
      if (!contactScroller) return;
      const threshold = 20;
      let scrolled = false;
      contactAdd({
        read(f){ scrolled = f.scrollLeft > threshold; },
        write(){ contactScroller.classList.toggle('is-scrolled', scrolled); }
      });
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
      contactScroller.scrollLeft = 0;
    })();

    // ---- progress ticks: mark whichever box is nearest the centre ----
    (function(){
      const progress = document.getElementById('contactProgress');
      const boxes = document.querySelectorAll('.contact-box');
      if (!contactScroller || !progress || !boxes.length) return;

      boxes.forEach(() => {
        const tick = document.createElement('span');
        tick.className = 'tick';
        progress.appendChild(tick);
      });
      const ticks = progress.querySelectorAll('.tick');

      let closest = 0;
      contactAdd({
        read(f){
          const center = f.scrollLeft + f.clientWidth / 2;
          let closestDist = Infinity;
          for (let i = 0; i < boxes.length; i++){
            const dist = Math.abs(boxes[i].offsetLeft + boxes[i].offsetWidth / 2 - center);
            if (dist < closestDist){ closestDist = dist; closest = i; }
          }
        },
        write(){
          for (let i = 0; i < ticks.length; i++) ticks[i].classList.toggle('active', i === closest);
        }
      });
    })();

    // ---- the X grows as its box leaves the centre ----
    (function(){
      const xBox = document.querySelector('.contact-box[data-label="X"]');
      const glyph = document.querySelector('.x-glyph');
      if (!contactScroller || !xBox || !glyph) return;

      const originalSize = 9;
      // 15rem, not 22: the glyph no longer stretches the box, so at 22 its ink
      // ran the full height of the shrunken box and touched both edges. This
      // leaves it breathing room at the top of the scale.
      const bigSize = 15;
      let size = originalSize;

      contactAdd({
        read(f){
          const viewCenter = f.scrollLeft + f.clientWidth / 2;
          const boxCenter = xBox.offsetLeft + xBox.offsetWidth / 2;
          const windowDist = xBox.offsetWidth + 24;
          const progress = Math.min(Math.abs(boxCenter - viewCenter) / windowDist, 1);
          size = originalSize + progress * (bigSize - originalSize);
        },
        write(){ glyph.style.fontSize = size.toFixed(2) + 'rem'; }
      });
    })();

    // ---- the Threads line draws itself on ----
    // The mark is one traced line (see contact.html). The closer its box is to
    // the middle of the page the more of it is drawn, from the start of the
    // line to the end; dead centre is the whole logo, and as the box moves on
    // the line is taken back off the same way. Slowed two ways: the run starts
    // 1.6 box-widths from centre rather than one, and the line trails the
    // scroll, easing towards where it should be (time constant TRAIL), so even
    // a quick swipe draws it at an unhurried pace.
    (function(){
      const box = document.querySelector('.contact-box[data-label="Threads"]');
      const line = document.querySelector('.threads-line');
      if (!contactScroller || !box || !line) return;
      const RANGE = 1.6, TRAIL = 0.45;          // box-widths of run; seconds to catch up ~63%
      let target = 0, drawn = 0, raf = 0, last = 0;

      function follow(now){
        const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
        last = now;
        drawn += (target - drawn) * (1 - Math.exp(-dt / TRAIL));
        if (Math.abs(target - drawn) < 0.0005) drawn = target;
        line.style.strokeDashoffset = (1 - drawn).toFixed(4);
        if (drawn !== target) raf = requestAnimationFrame(follow);
        else { raf = 0; last = 0; }
      }

      contactAdd({
        read(f){
          // measured on screen against the page's middle, where the rail now
          // snaps a box to; offsetLeft is taken from the page wrapper and reads
          // 32px off, which left the line a sliver short of whole when centred
          const r = box.getBoundingClientRect();
          const off = (r.left + r.width / 2) - document.documentElement.clientWidth / 2;
          const windowDist = (box.offsetWidth + 24) * RANGE;
          const near = 1 - Math.min(Math.abs(off) / windowDist, 1);
          target = near * near * (3 - 2 * near);     // eased, so it settles into the full logo
        },
        write(){ if (!raf) raf = requestAnimationFrame(follow); }
      });
    })();

    // ---- the Instagram box's gradient roams freely ----
    // A Grainient of its own in Instagram's colours (the same engine as the
    // home background), turned up: wandering in every direction and turning,
    // fast, with a deep warp, so the colours sweep about the box dramatically.
    // The cursor drags them and a click swirls them while over the box. The
    // CSS gradient flow stays underneath as the fallback without WebGL2.
    (function(){
      const box = document.querySelector('.contact-box[data-label="Instagram"]');
      if (!box || typeof Grainient === 'undefined') return;
      const bg = Grainient(box, {
        colors:['#405DE6', '#5851DB', '#833AB4', '#C13584', '#E1306C', '#FD1D1D', '#F56040', '#FCAF45'],
        angle:45,
        speed:16,
        flow:2.4,
        scale:0.8,
        silk:0.3,
        grainAmount:0.05,
        stir:1.6,
        intro:false,
        wander:true
      });
      if (bg) box.classList.add('is-lit');
    })();

    // ---- LinkedIn's I and N part company ----
    (function(){
      const liBox = document.querySelector('.contact-box[data-label="LinkedIn"]');
      const letterI = document.querySelector('.li-i');
      const letterN = document.querySelector('.li-n');
      if (!contactScroller || !liBox || !letterI || !letterN) return;

      let offset = 0;
      contactAdd({
        read(f){
          const viewCenter = f.scrollLeft + f.clientWidth / 2;
          const boxCenter = liBox.offsetLeft + liBox.offsetWidth / 2;
          const windowDist = liBox.offsetWidth + 24;
          const progress = Math.min(Math.abs(boxCenter - viewCenter) / windowDist, 1);

          // Travel is the room each letter actually has before its outer edge meets
          // the box edge, taken from layout positions so the current transform does
          // not feed back into it. The old half-the-box formula ignored that the
          // pair starts side by side rather than both at the centre, so each letter
          // overshot by ~140px and spent most of the scroll clipped out of sight.
          const roomLeft  = letterI.offsetLeft;
          const roomRight = liBox.clientWidth - (letterN.offsetLeft + letterN.offsetWidth);
          const maxOffset = Math.max(0, Math.min(roomLeft, roomRight));
          offset = progress * maxOffset;
        },
        write(){
          letterI.style.transform = `translateX(${(-offset).toFixed(2)}px)`;
          letterN.style.transform = `translateX(${offset.toFixed(2)}px)`;
        }
      });
    })();

    // ---- EMAIL sweeps through its box ----
    (function(){
      const emailBox = document.querySelector('.contact-box[data-label="Email"]');
      const glyph = document.querySelector('.email-glyph');
      if (!contactScroller || !emailBox || !glyph) return;

      let translateX = 0;
      contactAdd({
        read(f){
          // Measured from viewport rects, not offsetLeft: .contact-boxes is not
          // positioned, so a box's offsetLeft resolves against .contact and does
          // not share an origin with scrollLeft. Mixing the two put the zero point
          // outside the box's travel, so progress sat clamped and the word never
          // swept through centre.
          const boxRect = emailBox.getBoundingClientRect();
          const signedDist = (boxRect.left + boxRect.width / 2) - (f.rect.left + f.rect.width / 2);
          // Denominator is the box's full-size width, not its live one. The boxes
          // shrink over 0.4s the moment scrolling starts, and dividing by a width
          // that is mid-transition made progress lurch through that window — the
          // jump you see in the word while the info circle is resizing.
          const windowDist = f.boxW + 24;
          const progress = Math.max(-1, Math.min(1, signedDist / windowDist));

          // The word slides right out of the box, .email-clip trimming it at the
          // edges, so only VISIBLE_CHARS of it remain at either extreme: IL when
          // the box is still to the right, EM once it has passed to the left.
          const TOTAL_CHARS = 5, VISIBLE_CHARS = 2;
          const glyphWidth = glyph.offsetWidth;
          const hideWidth = glyphWidth * (1 - VISIBLE_CHARS / TOTAL_CHARS);
          const sideGap = (emailBox.clientWidth - glyphWidth) / 2;

          translateX = -progress * (hideWidth + sideGap);
        },
        write(){ glyph.style.transform = `translateX(${translateX.toFixed(2)}px)`; }
      });
    })();

    // ---- the info circle, and the letters it turns white ----
    (function(){
      const infoBox = document.querySelector('.contact-info');
      const circle = document.querySelector('.info-circle');
      if (!contactScroller || !infoBox || !circle) return;

      const maxDiameter = 480;
      const minDiameter = 160;
      const textEls = document.querySelectorAll('.info-row .info-label, .info-row .info-value');

      // split each label/value into per-character spans so the color reveal
      // can happen letter-by-letter instead of on the whole word at once
      const chars = [];
      textEls.forEach(el => {
        const text = el.textContent;
        el.textContent = '';
        for (const c of text){
          const span = document.createElement('span');
          span.className = 'ch';
          span.textContent = c;
          if (c === ' ') span.style.whiteSpace = 'pre';
          el.appendChild(span);
          chars.push(span);
        }
      });

      // The circle's `left` is relative to the info box's padding box, so these
      // are what turn it into a viewport coordinate. Read once — a border width
      // does not change.
      const cs = getComputedStyle(infoBox);
      const borderL = parseFloat(cs.borderLeftWidth) || 0;
      const borderT = parseFloat(cs.borderTopWidth) || 0;
      const borderB = parseFloat(cs.borderBottomWidth) || 0;

      // Which characters sit on the circle once the page has settled, captured
      // below before the intro ever transforms anything.
      let settled = null;
      let holding = false;
      let diameter = maxDiameter, left = -maxDiameter / 2;
      const flags = [];

      contactAdd({
        read(f){
          // Through the intro, hold the settled answer rather than re-deriving it.
          // Hit-testing each character against live rects mid-intro asks about a
          // box that is being scaled and moved every frame, and the answer came
          // out as letters flicking between black and white all through the
          // reveal. The colours the row will end up with are already known, so
          // show those from the start and let nothing change until it is over.
          holding = !!(settled && contactScroller.classList.contains('is-intro'));
          if (holding){
            for (let i = 0; i < chars.length; i++) flags[i] = settled[i];
            return;
          }

          const boxRect = infoBox.getBoundingClientRect();
          const boxWidth = infoBox.offsetWidth;
          // full-size width, not the live one — see the note in the email effect:
          // a denominator that shrinks mid-swipe makes the circle jump
          const maxDist = f.boxW + f.gap;
          const progress = Math.min(Math.max(f.scrollLeft / maxDist, 0), 1);

          diameter = maxDiameter - progress * (maxDiameter - minDiameter);
          const radius = diameter / 2;
          const startLeft = -radius;
          const endLeft = boxWidth - diameter;
          left = startLeft + progress * (endLeft - startLeft);

          // The circle's centre is worked out, not measured. Reading it back
          // would mean writing the new size and then asking for its rect in the
          // same frame, which forces layout all over again — and the answer is
          // already implied by the two numbers just computed. `top:50%` plus
          // translateY(-50%) keeps the centre on the padding box's midline
          // whatever the diameter, so only the box's own rect is needed.
          const cx = boxRect.left + borderL + left + radius;
          const cy = boxRect.top + borderT + (boxRect.height - borderT - borderB) / 2;
          for (let i = 0; i < chars.length; i++){
            const r = chars[i].getBoundingClientRect();
            const px = r.left + r.width / 2;
            const py = r.top + r.height / 2;
            flags[i] = Math.hypot(px - cx, py - cy) <= radius;
          }
        },
        write(){
          if (!holding){
            circle.style.width = diameter + 'px';
            circle.style.height = diameter + 'px';
            circle.style.left = left + 'px';
          }
          for (let i = 0; i < chars.length; i++) chars[i].classList.toggle('on-circle', flags[i]);
        }
      });

      // Called once the first pass has run, while the boxes are still at their
      // natural size — the one chance to record the resting answer before the
      // intro collapses everything into its dot.
      captureContactSettled = function(){
        settled = chars.map(span => span.classList.contains('on-circle'));
      };
    })();

    // ---- wire the driver up, once, for all of the above ----
    if (contactScroller){
      contactScroller.addEventListener('scroll', function(){
        contactRequest();
        // when scrolling fully settles, force one authoritative pass so the final
        // resting state is always correct (no letters left white after swiping back)
        clearTimeout(contactSettleTimer);
        contactSettleTimer = setTimeout(contactRun, 120);  // for browsers without scrollend
      }, { passive:true });
      contactScroller.addEventListener('scrollend', contactRun);
      window.addEventListener('resize', function(){ contactStatic = null; contactRun(); });
      contactTrackResize();
      // Synchronous, not deferred: this runs before the intro's IIFE, so the
      // boxes are still at their natural size and this is the one chance to read
      // the resting layout. A rAF-deferred first pass would have measured the
      // boxes already collapsed to the intro's dot.
      contactRun();
      if (captureContactSettled) captureContactSettled();
    }

    // ===== Contact boxes intro =====
    // A hairline is struck from left to right, ink floods down it until it has
    // become a single dot -> that dot comes apart into a column of eight, and on the way apart each
    // one is already turning from a black dot into its own small rectangle — the
    // separating, the squaring off and the colour all run on the same progress ->
    // the column then unrolls into the row while zooming the rest of the way. The
    // reveal is finished before the turn starts, so what rotates is the real boxes
    // rather than black rectangles. Driven per box with transforms — the boxes'
    // own transform is otherwise unused, so nothing else is disturbed, and it all
    // resolves to `transform:none`.
    (function(){
      const scroller = document.querySelector('.contact-boxes');
      if (!scroller) return;
      // the boxes are hidden from the first paint till the intro has them (contact.html's head)
      function unwait(){ document.documentElement.classList.remove('contact-wait'); }
      const boxes = Array.prototype.slice.call(scroller.querySelectorAll('.contact-box'));
      if (boxes.length < 2){ unwait(); return; }
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches){ unwait(); return; }

      const DOT   = 12;     // square dot, px
      // THUMB and GAP trade against each other: the column has to stay inside the
      // row, so a wider thumbnail leaves less room between them. At 74/36 the
      // thumbnails were ~34px tall on a 36px pitch — barely 2px apart.
      const THUMB = 60;     // width of the small resolved box in the column, px
      const MARGIN = 5;     // px kept clear inside each rule, so it never touches
      // Nothing snaps and nothing overshoots. Every move eases in and out of rest,
      // and the holds between them are long enough to read as breath rather than
      // as beats — the whole thing is one slow exhale instead of a series of hits.
      // The dot is drawn rather than faded up: a hairline strikes across from the
      // left, then ink floods down it until the line has become the dot. Nothing
      // appears out of nowhere — every mark on screen was made by something.
      const LINE  = 1.5;    // px, the struck line's thickness
      // all over a third quicker than they first were (the owner asked for faster, three times)
      const DRAW  = 450;    // the line strikes left to right
      const INK   = 250;    // and floods down into the dot
      const HOLD  = 220;    // which then sits alone
      const SPLIT = 1050;   // comes apart, squares off and colours up, all as one
      const PAUSE = 260;    // the resolved column rests
      const OPEN  = 1040;   // column -> row, zooming the rest of the way
      const TOTAL = DRAW + INK + HOLD + SPLIT + PAUSE + OPEN;

      let done = false;
      const mid = (boxes.length - 1) / 2;
      // sine-in-out is the gentlest S there is: it leaves and reaches rest with
      // no abruptness at either end, which is what keeps the moves from reading
      // as snaps however far they travel.
      const easeInOutSine = t => -(Math.cos(Math.PI * t) - 1) / 2;
      // quart-in-out for the long move only — same shape, more weight behind it
      const easeInOutQuart = t => t < 0.5 ? 8*t*t*t*t : 1 - Math.pow(-2*t + 2, 4) / 2;
      const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;

      // The progress ticks echo the same gesture: collapsed on the centre while the
      // boxes are still a dot / column, then spreading out to their own places as
      // the row opens. Driven inline from here rather than via CSS because the bar
      // sits BEFORE .contact-boxes in the document, so no sibling selector reaches
      // it from the .is-intro class.
      const bar = document.getElementById('contactProgress');
      const ticks = bar ? Array.prototype.slice.call(bar.querySelectorAll('.tick')) : [];
      const barMid = bar ? (function(){ const r = bar.getBoundingClientRect(); return r.left + r.width / 2; })() : 0;
      const tickNat = ticks.map(function(t){ const r = t.getBoundingClientRect(); return r.left + r.width / 2 - barMid; });


      // measured before any transform is applied, so these are layout positions
      const s = scroller.getBoundingClientRect();
      const cx = s.left + s.width / 2, cy = s.top + s.height / 2;
      const nat = boxes.map(function(b){
        const r = b.getBoundingClientRect();
        return { x: r.left + r.width/2 - cx, y: r.top + r.height/2 - cy, w: r.width, h: r.height };
      });
      if (nat.some(n => !n.w || !n.h)){ unwait(); return; }   // not laid out yet; leave the page alone

      // Pitch down the column, derived rather than fixed. The column has to fit
      // between the grid's two horizontal rules at 33% and 67%, and that band is
      // a share of the VIEWPORT height while a fixed pitch is not — so on a short
      // window a hard-coded 40 pushed the top and bottom boxes straight through
      // the rules. Solving for the room actually available keeps it inside at any
      // height; the clamp stops it spreading absurdly on a very tall one or
      // closing right up on a very short one.
      const thumbH = THUMB * (nat[0].h / nat[0].w);
      const room = 0.34 * window.innerHeight;    // between the two rules
      const GAP = Math.max(22, Math.min(40,
        (room - thumbH - MARGIN * 2) / (boxes.length - 1)));

      function render(t){
        if (done) return;             // a late frame must not re-apply what finish() cleared
        const i0 = DRAW;                     // the flood begins
        const s0 = DRAW + INK + HOLD;        // the dot comes apart
        const o0 = s0 + SPLIT + PAUSE;       // the column turns into the row
        const draw  = Math.min(t / DRAW, 1);
        const ink   = t > i0 ? Math.min((t - i0) / INK, 1) : 0;
        const split = t > s0 ? Math.min((t - s0) / SPLIT, 1) : 0;
        const open  = t > o0 ? Math.min((t - o0) / OPEN, 1) : 0;
        const ed = easeInOutSine(draw);
        const ei = easeInOutSine(ink);
        // one progress drives the whole coming-apart: the spacing, the dot
        // squaring off into a rectangle, and the ink lifting off it
        const es = easeInOutSine(split);
        const eo = easeInOutQuart(open);
        // the column closes up a little ahead of the row spreading out — enough
        // to read as a turn, gentle enough not to look like two separate moves
        const ey = 1 - easeInOutSine(Math.min(open * 1.2, 1));

        // Nothing to fade: the line starts at zero width, so it enters by being
        // drawn rather than by turning up.
        scroller.style.setProperty('--intro-alpha', '1');
        // Resolves across the coming-apart, so it is finished well before the turn
        // begins — the boxes are fully themselves while still stacked, and it is
        // those that then rotate into the row.
        scroller.style.setProperty('--intro-ink', clamp01(1 - es).toFixed(3));
        scroller.style.setProperty('--intro-show', clamp01(es).toFixed(3));

        // trails the boxes a little, so the row is already on its way out before
        // the ticks follow it rather than the two moving as one block
        if (bar){
          const eb = easeInOutSine(clamp01((open - 0.12) / 0.78));
          bar.style.opacity = eb.toFixed(3);
          for (let i = 0; i < ticks.length; i++){
            ticks[i].style.transform = 'translateX(' + (-(1 - eb) * tickNat[i]).toFixed(2) + 'px)';
          }
        }

        for (let i = 0; i < boxes.length; i++){
          const n = nat[i], k = i - mid;
          // a transform offsets from the box's own layout position, so gathering
          // them all onto the centre means translating by -n and letting that
          // decay to zero as they open out into their real places
          // The mark's own size before the split: it widens to the dot while the
          // line is being struck, then deepens from a hairline to the full square
          // as the ink floods down. Both have finished by the time the split
          // starts, so this hands over at exactly DOT and the rest is unchanged.
          const dw = DOT * ed;
          const dh = LINE + (DOT - LINE) * ei;
          // The extra term pins the line's LEFT edge while it is being struck, so
          // it grows rightward from a fixed point instead of opening out from its
          // middle. It is zero the moment the line reaches full width.
          const x = -(1 - eo) * n.x - (DOT - dw) / 2;
          // No -n.y term. The boxes all share a centre line already, so the only
          // thing it contributed was the offset between the row's border-box
          // centre (which n is measured from) and its content-box centre — the
          // row's padding is 2.25rem top against 0.5rem bottom, so that gap is
          // ~14px, and the whole column was sitting that far above the boxes.
          const y = es * GAP * k * ey;
          // dot is square, so its two scales differ; the thumbnail is uniform, so
          // the box takes its true proportions back as it grows
          const thumb = THUMB / n.w;
          const sxT = (dw / n.w) + (thumb - DOT / n.w) * es;
          const syT = (dh / n.h) + (thumb - DOT / n.h) * es;
          const sx = sxT + (1 - sxT) * eo;
          const sy = syT + (1 - syT) * eo;
          boxes[i].style.transform =
            'translate(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px) scale(' + sx.toFixed(4) + ',' + sy.toFixed(4) + ')';
        }
      }

      function finish(){
        if (done) return;
        done = true;
        boxes.forEach(function(b){ b.style.transform = ''; });
        if (bar){
          bar.style.opacity = '';
          ticks.forEach(function(t){ t.style.transform = ''; });
        }
        scroller.classList.remove('is-intro');
        scroller.style.removeProperty('--intro-alpha');
        scroller.style.removeProperty('--intro-ink');
        scroller.style.removeProperty('--intro-show');
        // the scroll-driven effects measured nothing useful while the boxes were
        // mid-transform; give them one pass now that everything has settled
        window.dispatchEvent(new Event('resize'));
      }

      scroller.classList.add('is-intro');
      render(0);                      // dot state is up before the first paint
      unwait();

      function run(){
        const start = performance.now();
        (function step(now){
          const t = Math.max(0, Math.min(now - start, TOTAL));
          render(t);
          if (t < TOTAL) requestAnimationFrame(step); else finish();
        })(start);

        // The boxes are dot-sized and blank until the run completes, so never let
        // that state be the final one: if the frame loop stalls for any reason,
        // put the page into its normal state anyway.
        setTimeout(finish, TOTAL + 900);
      }

      run();
    })();

    // let users swipe the contact boxes in ANY direction (up/down or left/right),
    // with a sticky, magnetic feel after cathydolle.com: the wheel glides the
    // row towards where it is heading instead of jumping, and once input stops
    // the box nearest the middle glides into dead centre and holds there. A
    // touch drag follows the finger exactly, and on release the swipe's speed
    // carries on to decide which box it settles on. Any new input takes over
    // from a glide at once, so it never fights the hand.
    (function(){
      const scroller = document.querySelector('.contact-boxes');
      if (!scroller) return;
      const boxes = Array.prototype.slice.call(scroller.querySelectorAll('.contact-box'));
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      // Long enough that a mouse wheel's notches run together into one glide rather than
      // stepping (0.12 did), and the settle softer still, after a quiet long enough that a
      // trackpad's momentum has died away first, so the two never tug against each other.
      const GLIDE = 0.28;                        // seconds for the glide to cover ~63% of the way
      const SETTLE_GLIDE = 0.4;                  // the same, gliding into the middle on a box
      const SETTLE_AFTER = 260;                  // ms of quiet before the nearest box is pulled in

      function maxScroll(){ return scroller.scrollWidth - scroller.clientWidth; }
      function clampLeft(v){ return Math.max(0, Math.min(maxScroll(), v)); }
      // How far a box's centre is from the middle of the page, measured on
      // screen: offsetLeft is taken from the page wrapper, not the row, and read
      // 32px off, and the row's own box isn't quite centred on the page either.
      // The scrollLeft that centres the box is the current one plus that.
      function offCentre(box){
        const r = box.getBoundingClientRect();
        return (r.left + r.width / 2) - document.documentElement.clientWidth / 2;   // the page's middle
      }
      function centreOf(box){ return clampLeft(scroller.scrollLeft + offCentre(box)); }
      // the box that would be nearest the middle with the row at `left`
      function nearest(left){
        const shift = left - scroller.scrollLeft;
        let best = boxes[0], gap = Infinity;
        boxes.forEach(function(b){
          const d = Math.abs(offCentre(b) - shift);
          if (d < gap){ gap = d; best = b; }
        });
        return best;
      }

      let target = scroller.scrollLeft, holdBox = null, holdUntil = 0, raf = 0, last = 0, quiet = 0;

      // eases the row towards target; while settling on a box, target follows
      // that box, since the boxes change width as the row scrolls. The position
      // is kept here as a fraction (pos): scrollLeft rounds to whole pixels, so
      // reading it back each frame swallowed the last sub-pixel steps and left
      // the glide stalled a few pixels short, running forever.
      let pos = scroller.scrollLeft;
      function glide(now){
        raf = 0;
        if (Math.abs(scroller.scrollLeft - pos) > 1) pos = scroller.scrollLeft;   // moved by something else
        if (holdBox) target = centreOf(holdBox) + (pos - scroller.scrollLeft);
        const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
        last = now;
        pos = reduce ? target : pos + (target - pos) * (1 - Math.exp(-dt / (holdBox ? SETTLE_GLIDE : GLIDE)));
        if (Math.abs(target - pos) < 0.5) pos = target;
        scroller.scrollLeft = pos;
        if (pos !== target){ raf = requestAnimationFrame(glide); return; }
        // arrived. Keep holding on the box through the boxes' 0.4s resize, which
        // still moves it after the glide itself has arrived, and until it is
        // within a pixel of the middle (scrollLeft moves in whole pixels, so
        // asking for less only makes it twitch between two); then let go.
        if (holdBox && (now < holdUntil || (Math.abs(offCentre(holdBox)) > 1 && now < holdUntil + 1500))){
          raf = requestAnimationFrame(glide);
          return;
        }
        last = 0;
        // one last, authoritative pass for the scroll effects at the box's final
        // resting place (the same as the scroll-end pass), so artwork driven by
        // the scroll, like the Threads line, ends exactly where it should
        contactRun();
        requestAnimationFrame(contactRun);
      }
      function run(){ if (!raf) raf = requestAnimationFrame(glide); }
      function settleSoon(){
        clearTimeout(quiet);
        quiet = setTimeout(function(){ holdBox = nearest(target); holdUntil = performance.now() + 700; run(); }, SETTLE_AFTER);
      }

      // wheel handler on the whole window so a swipe ANYWHERE on the contact
      // page scrolls the boxes — driven by whichever axis the swipe favours.
      // nothing moves the row while the opening intro is assembling the boxes
      function intro(){ return scroller.classList.contains('is-intro'); }

      window.addEventListener('wheel', function(e){
        if (intro()){ e.preventDefault(); return; }
        const max = maxScroll();
        if (max <= 0) return;
        let d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        if (e.deltaMode === 1) d *= 16;                        // lines -> px
        else if (e.deltaMode === 2) d *= scroller.clientWidth;  // pages -> px
        if (d === 0) return;
        if (!raf) target = pos = scroller.scrollLeft;           // pick up from wherever the row is
        // release to the page when there's no more room in that direction
        if ((d < 0 && target <= 0) || (d > 0 && target >= max - 1)) return;
        holdBox = null;
        target = clampLeft(target + d);
        run();
        settleSoon();
        e.preventDefault();
      }, { passive:false });

      // touch: dominant axis of the swipe drives horizontal scroll (anywhere on the page)
      let startX = 0, startY = 0, startLeft = 0, lastMove = 0, lastT = 0, speed = 0;
      window.addEventListener('touchstart', function(e){
        if (intro()) return;
        clearTimeout(quiet);
        cancelAnimationFrame(raf); raf = 0; last = 0; holdBox = null;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        startLeft = target = pos = scroller.scrollLeft;
        lastMove = 0; lastT = performance.now(); speed = 0;
      }, { passive:true });
      window.addEventListener('touchmove', function(e){
        if (intro()){ e.preventDefault(); return; }
        const dx = e.touches[0].clientX - startX;
        const dy = e.touches[0].clientY - startY;
        const move = Math.abs(dy) > Math.abs(dx) ? dy : dx;
        const max = maxScroll();
        const clamped = Math.max(0, Math.min(max, startLeft - move));
        scroller.scrollLeft = target = pos = clamped;
        const now = performance.now();
        if (now > lastT) speed = speed * 0.6 + ((lastMove - move) / (now - lastT)) * 0.4;   // px per ms, smoothed
        lastMove = move; lastT = now;
        // keep the page still only while the boxes still have somewhere to go
        if (clamped > 0 && clamped < max) e.preventDefault();
      }, { passive:false });
      window.addEventListener('touchend', function(){
        if (intro()) return;
        // carry the swipe on for a quarter second's worth of its speed, then
        // settle on whichever box that lands nearest
        pos = scroller.scrollLeft;
        holdBox = nearest(clampLeft(pos + speed * 250));
        holdUntil = performance.now() + 700;
        run();
      }, { passive:true });
    })();

    // ===== Arriving from inside the site =====
    // Following a link to another page of the site leaves a flag in
    // sessionStorage. That page's inline head script reads it and marks <html>
    // with .pt-open before the body renders, so its .reveal elements don't fade
    // in again for someone who is already on the site. (The flag and class
    // are named for an earlier page transition; there is none now, pages just
    // cut.)
    (function(){
      const KEY = 'pageTransition';

      function isInternal(a){
        if (!a || !a.getAttribute) return false;
        const href = a.getAttribute('href');
        if (!href) return false;
        if (a.target && a.target !== '_self') return false;
        if (a.hasAttribute('download')) return false;
        if (a.hasAttribute('data-copy')) return false;          // the copy-email box
        if (/^(#|mailto:|tel:|javascript:)/i.test(href)) return false;
        return a.origin === window.location.origin &&           // same site only
               a.pathname !== window.location.pathname;         // not the page we're on
      }

      document.addEventListener('click', function(e){
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        if (e.defaultPrevented) return;    // handled in place (WHO IS), no page change
        const link = e.target.closest && e.target.closest('a[href]');
        if (!isInternal(link)) return;
        try { sessionStorage.setItem(KEY, '1'); } catch(_){}
      });
    })();

    // Prefetch a page of the site as soon as its link is hovered (or pressed),
    // via Speculation Rules, so a click changes page without first sitting on
    // the old one for a network round trip. Prefetch only fetches the HTML — none of
    // the page's scripts run early — so the sessionStorage flag above still
    // reaches it. Browsers without Speculation Rules just skip this.
    (function(){
      if (!HTMLScriptElement.supports || !HTMLScriptElement.supports('speculationrules')) return;
      const rules = document.createElement('script');
      rules.type = 'speculationrules';
      rules.textContent = JSON.stringify({
        prefetch:[{ source:'document', where:{ href_matches:'/*' }, eagerness:'moderate' }]
      });
      document.head.appendChild(rules);
    })();

    // Clicking a box with data-copy puts that text on the clipboard instead of
    // following the link. The href stays a real mailto: so the box still does
    // something sensible if this script never runs.
    (function(){
      const boxes = document.querySelectorAll('.contact-box[data-copy]');
      if (!boxes.length) return;

      function copy(text){
        if (navigator.clipboard && window.isSecureContext){
          return navigator.clipboard.writeText(text);
        }
        // fallback for non-secure contexts (plain http, older browsers)
        return new Promise(function(resolve, reject){
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0;';
          document.body.appendChild(ta);
          ta.select();
          ta.setSelectionRange(0, text.length);
          let ok = false;
          try { ok = document.execCommand('copy'); } catch(_){}
          ta.remove();
          ok ? resolve() : reject();
        });
      }

      boxes.forEach(function(box){
        const text = box.getAttribute('data-copy');
        // the big word inside the box — swapped in place, so it stays exactly where
        // it already sits (same element, same centring, same slide-on-scroll)
        const glyph = box.querySelector('.email-glyph');
        const original = glyph ? glyph.textContent : null;
        let revert = null;

        function showCopied(){
          clearTimeout(revert);
          box.classList.add('is-copied');
          if (glyph) glyph.textContent = 'Copied';
          revert = setTimeout(function(){
            box.classList.remove('is-copied');
            if (glyph) glyph.textContent = original;
          }, 2000);
        }

        box.addEventListener('click', function(e){
          // let modifier / middle clicks fall through to the real mailto: link
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          copy(text).then(showCopied, function(){});
        });
      });
    })();

    (function(){
      const src = document.querySelector('.github-icon-src');
      const img = document.querySelector('.github-icon');
      if (!src || !img) return;

      const pixelSize = 20;
      const svgData = new XMLSerializer().serializeToString(src);
      const svgUrl = 'data:image/svg+xml;base64,' + btoa(svgData);

      const tempImg = new Image();
      tempImg.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = pixelSize;
        canvas.height = pixelSize;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(tempImg, 0, 0, pixelSize, pixelSize);
        img.src = canvas.toDataURL('image/png');
      };
      tempImg.src = svgUrl;
    })();

    (function(){
      function atBottom(){
        return window.scrollY + window.innerHeight >= document.documentElement.scrollHeight;
      }
      // a project's page scrolls by itself, inside a page that doesn't
      function inDetail(e){ return e.target.closest && e.target.closest('.view-detail'); }

      window.addEventListener('wheel', function(e){
        if (inDetail(e)) return;
        if (window.scrollY <= 0 && e.deltaY < 0){
          e.preventDefault();
        } else if (atBottom() && e.deltaY > 0){
          e.preventDefault();
        }
      }, { passive:false });

      let touchStartY = 0;
      window.addEventListener('touchstart', function(e){
        touchStartY = e.touches[0].clientY;
      }, { passive:true });
      window.addEventListener('touchmove', function(e){
        if (inDetail(e)) return;
        const deltaY = e.touches[0].clientY - touchStartY;
        if (window.scrollY <= 0 && deltaY > 0){
          e.preventDefault();
        } else if (atBottom() && deltaY < 0){
          e.preventDefault();
        }
      }, { passive:false });
    })();

/* Work list previews (lab.html): hovering a row shows that piece's
   logo on the row's own line, in the middle of the page, via the matching
   data-preview / data-name pair. Each image is placed at its own row, so one
   fading out stays where it was while the next fades in on its line. */
(function(){
  const rows = document.querySelectorAll('.work-row[data-preview]');
  if (!rows.length) return;
  let active = null;   // { row, img } under the pointer
  function place(row, img){
    const r = row.getBoundingClientRect();
    img.style.top = (r.top + r.height / 2) + 'px';
  }
  rows.forEach(function(row){
    const img = document.querySelector('.work-preview-img[data-name="' + row.getAttribute('data-preview') + '"]');
    if (!img) return;
    row.addEventListener('mouseenter', function(){
      place(row, img);
      img.classList.add('is-active');
      active = { row: row, img: img };
    });
    row.addEventListener('mouseleave', function(){
      img.classList.remove('is-active');
      if (active && active.img === img) active = null;
    });
  });
  // the preview is fixed and the rows scroll, so keep it on its line
  window.addEventListener('scroll', function(){ if (active) place(active.row, active.img); }, { passive:true });
  window.addEventListener('resize', function(){ if (active) place(active.row, active.img); });
})();

/* Header scramble — hovering a letter of home's name, WORK, PLAYGROUND, JOURNEY,
   ABOUT, CONTACT or time, or of an inner page's CLOSE (its brackets keep their
   own fade), decrypts just that letter: it churns through random glyphs and
   locks back, with the work list's glyph set, steps and tick. Each letter is its
   own box, held at the width it had inside the word
   (measured once the fonts are in, kerning included, kept in em), so the evenly
   spread line never shifts (WORK, and PLAYGROUND, are in a proportional face).
   Commas and spaces stay put. The real word sits in aria-label on the links and
   in a .sr-only copy on the name and time, which are plain text and can't take
   one. The time changes every second, so its letters stay in place and take new
   values through _setTime; a letter mid-churn settles on the latest one. It's
   all mono, so those letters need no held width. Reduced motion: no effect. */
(function(){
  const links = document.querySelectorAll('header .home-nav, header .home-name:not(.home-logo), .close-label');
  if (!links.length) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const GLYPHS = '01<>[]{}/\\|=+*-#%&$ABCDEFGHKMNXZ';
  const STEPS = 14;
  const TICK_MS = 40;
  // now and then a churning glyph comes up red or blue (.glitch-red / .glitch-blue)
  function tint(ch, off){
    const r = off ? 1 : Math.random();
    ch.classList.toggle('glitch-red', r < GLITCH / 2);
    ch.classList.toggle('glitch-blue', r >= GLITCH / 2 && r < GLITCH);
  }
  const GLITCH = 0.22;                 // the chance a glyph comes up in colour

  function scramble(ch){
    if (ch._scr) return;               // let a run finish rather than restart it
    let step = 0;
    ch._scr = setInterval(function(){
      step++;
      ch.textContent = GLYPHS[(Math.random() * GLYPHS.length) | 0];
      tint(ch);
      if (step >= STEPS){
        clearInterval(ch._scr);
        ch._scr = null;
        ch.textContent = ch._letter;
        tint(ch, true);
      }
    }, TICK_MS);
  }

  function split(a){
    const word = a.textContent;
    const node = a.firstChild;
    const size = parseFloat(getComputedStyle(a).fontSize);
    const range = document.createRange();
    const widths = Array.from(word, function(c, i){
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      return range.getBoundingClientRect().width / size;
    });
    a.textContent = '';
    if (a.tagName === 'A') a.setAttribute('aria-label', word);
    else {
      const real = document.createElement('span');
      real.className = 'sr-only';
      real.textContent = word;
      a.appendChild(real);
    }
    Array.from(word).forEach(function(letter, i){
      const ch = document.createElement('span');
      ch.className = 'home-ch';
      ch.setAttribute('aria-hidden', 'true');
      ch.style.width = widths[i] + 'em';
      ch.textContent = letter;
      ch._letter = letter;
      if (letter !== ',' && letter !== ' ') ch.addEventListener('mouseenter', function(){ scramble(ch); });
      a.appendChild(ch);
    });
  }

  document.fonts.ready.then(function(){ links.forEach(split); });

  const clock = document.getElementById('bkk-time');
  if (!clock) return;
  const first = clock.textContent;
  const real = document.createElement('span');
  const letters = [];
  real.className = 'sr-only';
  clock.textContent = '';
  clock.appendChild(real);
  clock._setTime = function(text){
    const chars = Array.from(text);
    real.textContent = text;
    while (letters.length > chars.length) letters.pop().remove();
    chars.forEach(function(letter, i){
      let ch = letters[i];
      if (!ch){
        const made = ch = letters[i] = document.createElement('span');
        made.setAttribute('aria-hidden', 'true');
        made.addEventListener('mouseenter', function(){ if (!/\s/.test(made._letter)) scramble(made); });
        clock.appendChild(made);
      }
      if (ch._letter === letter) return;
      ch._letter = letter;
      if (!ch._scr) ch.textContent = letter;
    });
  };
  clock._setTime(first);
})();

/* Work list scramble (lab.html) — same glyph set/steps/tick as the home
   page's blurb-link decode. Bound to the whole row (not just the name span)
   so the hit area matches the row's own hover highlight, and runs on BOTH the
   name (left) and the tags/year (right) so hovering either side of the row
   shows the effect, not just the name text specifically. Spaces, the middle
   dot and its NBSP padding are left alone so the "  ·  " separator never
   scrambles into noise. */
(function(){
  const rows = document.querySelectorAll('.work-row');
  if (!rows.length) return;
  const GLYPHS = '01<>[]{}/\\|=+*-#%&$ABCDEFGHKMNXZ';
  const STEPS = 14;
  const TICK_MS = 40;

  const GLITCH = 0.22;                  // hovered, the chance a glyph comes up red or blue
  const esc = c => c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '&' ? '&amp;' : c;
  function scramble(el, hovered){
    if (!el || el._animating) return;   // don't restart mid-animation (prevents glitch)
    const original = el.textContent;
    el._animating = true;
    const chars = Array.from(original);
    const total = chars.length;
    let step = 0;
    clearInterval(el._scr);
    el._scr = setInterval(function(){
      step++;
      const revealed = Math.floor(total * step / STEPS);
      let out = '';
      for (let i = 0; i < total; i++){
        const c = chars[i];
        if (i < revealed || c === ' ' || c === ' ' || c === '·'){ out += esc(c); continue; }
        const g = esc(GLYPHS[(Math.random() * GLYPHS.length) | 0]);
        // hovered, now and then a glyph comes up red or blue
        const r = hovered ? Math.random() : 1;
        out += r < GLITCH / 2 ? '<span class="glitch-red">' + g + '</span>'
          : r < GLITCH ? '<span class="glitch-blue">' + g + '</span>' : g;
      }
      el.innerHTML = out;
      if (step >= STEPS){
        clearInterval(el._scr);
        el.textContent = original;
        el._animating = false;
      }
    }, TICK_MS);
  }

  rows.forEach(function(row){
    const name = row.querySelector('.work-name');
    const kind = row.querySelector('.work-kind');
    const meta = row.querySelector('.work-meta');
    row.addEventListener('mouseenter', function(){
      scramble(name, true);
      scramble(kind, true);
      scramble(meta, true);
    });
  });

  // Also decode in on arrival — every row scrambles once as soon as the page
  // opens, each one starting a beat after the last rather than all at once.
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduceMotion){
    rows.forEach(function(row, i){
      setTimeout(function(){
        scramble(row.querySelector('.work-name'));
        scramble(row.querySelector('.work-kind'));
        scramble(row.querySelector('.work-meta'));
      }, i * 150);
    });
  }
})();

/* Pop-ups (home): ABOUT opens #whois and CONTACT opens #contact-pop in place,
   each opener naming its pop-up in aria-controls, instead of going to
   about.html / contact.html (a modified click, for a new tab, still goes
   there). Clicking an opener again closes its pop-up; opening one closes the
   other. While one is open a click anywhere else closes it (a link inside it
   still goes where it goes), and so does Esc. */
(function(){
  const html = document.documentElement;
  const pops = Array.prototype.slice.call(document.querySelectorAll('[data-pop]')).map(function(opener){
    return { opener:opener, panel:document.getElementById(opener.getAttribute('aria-controls')) };
  }).filter(p => p.panel);
  if (!pops.length) return;

  function isOpen(p){ return p.panel.classList.contains('is-open'); }
  // closing a pop-up that holds a frame (CONTACT) asks the page in it to play
  // its exit first; it answers 'pop-close' when done, and if it never does
  // (not loaded yet, say) the pop-up closes anyway
  function requestClose(p){
    // a pop-up with an exit of its own (ABOUT's blocks flying back out) plays
    // it, then closes
    if (typeof p.panel.exit === 'function'){
      if (p.closing) return;
      p.closing = true;
      p.panel.exit().then(function(){ if (isOpen(p)) setOpen(p, false); });
      return;
    }
    const frame = p.panel.querySelector('iframe[data-src]');
    if (!frame || !frame.getAttribute('src') || !frame.contentWindow){ setOpen(p, false); return; }
    if (p.closing) return;
    p.closing = true;
    frame.contentWindow.postMessage('pop-exit', window.location.origin);
    p.fallback = setTimeout(function(){ if (isOpen(p)) setOpen(p, false); }, 1500);
  }
  function setOpen(p, on){
    p.closing = false;
    clearTimeout(p.fallback);
    // a pop-up holding a frame (CONTACT) loads it fresh on every open, so its
    // intro plays again, and lets it go once the fade-out is over
    const frame = p.panel.querySelector('iframe[data-src]');
    if (frame){
      clearTimeout(p.unload);
      if (on) frame.src = frame.getAttribute('data-src');
      else p.unload = setTimeout(function(){ if (!isOpen(p)) frame.removeAttribute('src'); }, 600);
    }
    p.panel.classList.toggle('is-open', on);
    p.panel.inert = !on;
    p.panel.setAttribute('aria-hidden', on ? 'false' : 'true');
    p.opener.setAttribute('aria-expanded', on ? 'true' : 'false');
    html.classList.toggle('whois-open', pops.some(isOpen));
    // the walkers keep out of PLAYGROUND and CONTACT ("Home steps")
    html.classList.toggle('steps-off', pops.some(q => isOpen(q) && q.panel.id !== 'whois'));
    // focus left inside a closing panel would vanish with it
    if (!on && p.panel.contains(document.activeElement)) p.opener.focus({ preventScroll:true });
  }

  pops.forEach(function(p){
    p.opener.addEventListener('click', function(e){
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      pops.forEach(q => { if (q !== p && isOpen(q)) requestClose(q); });
      if (isOpen(p)) requestClose(p); else setOpen(p, true);
    });
  });
  // the click that opens a pop-up is its opener's own, which runs first; it
  // mustn't reach here and close the pop-up straight away
  document.addEventListener('click', function(e){
    pops.forEach(function(p){
      if (isOpen(p) && !p.opener.contains(e.target)) requestClose(p);
    });
  });
  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape') pops.forEach(p => { if (isOpen(p)) requestClose(p); });
  });
  // the framed contact page is done with its exit (or was asked to close by a
  // click on its empty space or Esc) — see "Embedded contact" below
  window.addEventListener('message', function(e){
    if (e.origin !== window.location.origin || e.data !== 'pop-close') return;
    pops.forEach(p => { if (isOpen(p)) setOpen(p, false); });
  });
})();

/* Back from View all (home, from playground.html's [CLOSE]): the way there run backwards, the
   window fading in from the colour it left on and the header coming back down through its
   masks. The head script has put it up there already. */
(function(){
  const html = document.documentElement;
  if (!html.classList.contains('view-back')) return;
  const cover = document.createElement('div');
  cover.className = 'view-fade';
  document.body.appendChild(cover);
  cover.animate([{ opacity:1 }, { opacity:0 }], { duration:400, easing:'ease-in-out', fill:'forwards' }).finished.then(function(){
    cover.remove();
    const letters = Array.prototype.slice.call(document.querySelectorAll('header .home-ch'));
    const landing = letters.map(function(letter){
      return letter.animate([{ transform:'translateY(-115%)' }, { transform:'none' }],
        { duration:800, easing:'cubic-bezier(0.16, 1, 0.3, 1)', fill:'both' });
    });
    Promise.all(landing.map(a => a.finished)).then(function(){
      html.classList.remove('view-all', 'view-back');
      landing.forEach(a => a.cancel());
    });
  });
})();

/* View all (playground.html): on opening the tiles slide up from the bottom of the window,
   solid and steady, slowing into place, one after another in a new mixed order each time,
   never starting with the first. It waits for the screens themselves, or not for long. Hovering a tile dims every other project's. The videos play once the page
   is up; with reduced motion they stay on their posters and nothing rises.

   Clicking a tile opens its project, as gilhuybrecht.com does: the other projects go soft
   behind a frosted layer, the project's own tiles lift out of the grid, tilting as they fly
   to a big column on the right, and the text rises line by line through masks on the left,
   as the Playground list does, staying put while the column scrolls. The column holds copies
   of the tiles' media, so each flies from its tile's place. On closing the text goes up out
   of its masks, the map below slides away just behind it, and as they go the frost lifts and
   the screens fly back, all overlapping, as one movement: Esc, the browser's back, or a click anywhere but on a screen; once
   they're all home, [CLOSE] slides back down from above the window. At the
   bottom left, after cathydolle.com's case studies, a little map of the column: a thumbnail
   of every screen, each one a way to it, and a frame that follows the scroll, showing what's
   in view. It slides off to the left on closing.

   Arriving with a project's name in the address (home's SOLE VAULT), the tiles rise as ever,
   and once they've landed that project opens from them as if clicked.

   [CLOSE] is the way in run backwards: the tiles drop off the bottom of the window in a mixed
   order, and home takes it from there ("Back from View all"). */
(function(){
  const tiles = Array.prototype.slice.call(document.querySelectorAll('.view-tile'));
  if (!tiles.length) return;
  const html = document.documentElement;
  const grid = tiles[0].parentElement;
  const RISE_MS = 700, RISE_STEP_MS = 65, WAIT_MS = 1500, ASKED_AFTER_MS = 120;

  // each tile's picture or video in a frame of its own, so hovering can zoom it inside that
  // frame without the tile growing
  tiles.forEach(function(tile){
    const media = tile.querySelector('img, video');
    const frame = document.createElement('span');
    frame.className = 'view-media';
    media.parentNode.insertBefore(frame, media);
    frame.appendChild(media);
  });
  // hovering a project: every other project's screens go darker, and its own zoom in a little
  function dim(project){
    tiles.forEach(function(tile){
      const own = tile.getAttribute('data-project') === project;
      tile.classList.toggle('is-dim', !!project && !own);
      tile.classList.toggle('is-hot', !!project && own);
    });
  }
  grid.addEventListener('mouseover', function(e){
    const tile = e.target.closest('.view-tile');
    dim(tile && tile.getAttribute('data-project'));
  });
  grid.addEventListener('mouseleave', function(){ dim(null); });

  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function mixed(list){
    const order = list.slice();
    for (let i = order.length - 1; i > 0; i--){
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }
  // the tiles moving in and out go a column at a time, all of a column's tiles together, as one
  function columns(){
    const lefts = [], cols = [];
    tiles.forEach(function(tile){
      let c = lefts.indexOf(tile.offsetLeft);
      if (c < 0){ c = lefts.push(tile.offsetLeft) - 1; cols.push([]); }
      cols[c].push(tile);
    });
    return cols;
  }
  // how far a column goes down to be out of the window: as far as its top tile has to
  function drop(column){
    return Math.max(80, Math.max.apply(null, column.map(function(tile){
      return innerHeight - tile.getBoundingClientRect().top;
    })));
  }
  // while they move, each row stacks over the rows below it, so a tile from the second row
  // on passes under the first row's on its way up (or down), never over them
  function stackRows(){
    const tops = [];
    tiles.forEach(function(tile){
      if (tops.indexOf(tile.offsetTop) < 0) tops.push(tile.offsetTop);
    });
    tops.sort(function(a, b){ return a - b; });
    tiles.forEach(function(tile){
      tile.style.zIndex = tops.length - tops.indexOf(tile.offsetTop);
    });
  }
  function unstackRows(){
    tiles.forEach(function(tile){ tile.style.zIndex = ''; });
  }
  const closer = document.querySelector('.close-btn');
  if (closer) closer.addEventListener('click', function(e){
    if (calm || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (html.classList.contains('view-going')) return;
    html.classList.add('view-going', 'view-rising');
    stackRows();
    const falling = [];
    mixed(columns()).forEach(function(column, i){
      const below = drop(column);
      column.forEach(function(tile){
        falling.push(tile.animate([{ transform:'none' }, { transform:'translateY(' + below + 'px)' }],
          { duration:RISE_MS, delay:i * RISE_STEP_MS, easing:'cubic-bezier(0.9, 0, 0.6, 1)', fill:'both' }).finished);
      });
    });
    Promise.all(falling).then(function(){
      try {
        sessionStorage.setItem('viewBack', '1');
        sessionStorage.setItem('pageTransition', '1');
      } catch(err){}
      window.location.href = closer.href;
    });
  });
  // back again from the browser's memory of the page, tiles gone and all
  window.addEventListener('pageshow', function(e){
    if (!e.persisted || !html.classList.contains('view-going')) return;
    html.classList.remove('view-going', 'view-rising');
    tiles.forEach(tile => tile.getAnimations().forEach(a => a.cancel()));
    unstackRows();
  });
  const FLY_MS = 750, STAGGER_MS = 35, TEXT_AT_MS = 480, TEXT_MS = 800, TEXT_STEP_MS = 70, TEXT_OUT_MS = 480, TEXT_OUT_STEP_MS = 30, MAP_OUT_MS = 620;
  // closing, overlapped: the map follows the words out this soon, and the frost starts to lift
  // and the screens to fly back this soon, while the words are still going
  const MAP_OUT_AT_MS = 180, BACK_AT_MS = 360, EXTRAS_OUT_MS = 460, FLY_BACK_MS = 1120;
  let open = null;      // the project on show
  let busy = false;
  let closing = false;      // asked to close, by a click, Esc or the browser's back
  let leaveAfter = false;   // asked in mid-flight: closes the moment it has landed
  // one way back per project, however many clicks, or the page itself would be left
  function leave(){
    if (!open || closing) return;
    closing = true;
    history.back();
  }

  document.querySelectorAll('.view-detail').forEach(function(detail){
    const project = detail.getAttribute('data-project');
    const own = tiles.filter(tile => tile.getAttribute('data-project') === project);
    const column = detail.querySelector('.view-column');
    // a copy of each tile's media, then any screens that are only here, after the tile they
    // go with; those take no part in the flight, so they're held back until it's over
    const extras = Array.prototype.slice.call(column.querySelectorAll('.view-shot'));
    const shots = [];
    own.forEach(function(tile, i){
      const shot = document.createElement('figure');
      shot.className = 'view-shot';
      shot.appendChild(tile.querySelector('img, video').cloneNode(true));
      column.appendChild(shot);
      shots.push({ el:shot, tile:tile });
      extras.filter(extra => +extra.getAttribute('data-with') === i + 1).forEach(function(extra){
        column.appendChild(extra);
      });
    });
    function hold(on){ extras.forEach(extra => extra.classList.toggle('is-held', on)); }

    const map = document.createElement('div');
    const frame = document.createElement('span');
    const screens = Array.prototype.slice.call(column.querySelectorAll('.view-shot'));
    map.className = 'view-map';
    map.style.setProperty('--screens', screens.length);
    frame.className = 'view-map-frame';
    screens.forEach(function(screen, i){
      const thumb = document.createElement('button');
      const media = screen.firstElementChild;
      const picture = document.createElement('img');
      thumb.type = 'button';
      thumb.className = 'view-thumb';
      thumb.setAttribute('aria-label', 'Go to screen ' + (i + 1));
      picture.src = media.poster || media.getAttribute('src');
      picture.alt = '';
      thumb.appendChild(picture);
      thumb.addEventListener('click', function(){
        detail.scrollTo({ top:screen.offsetTop - column.offsetTop - 16, behavior:calm ? 'auto' : 'smooth' });
      });
      map.appendChild(thumb);
    });
    map.appendChild(frame);
    detail.querySelector('.view-info').appendChild(map);
    function follow(){
      const tall = map.offsetHeight / detail.scrollHeight;
      frame.style.height = detail.clientHeight * tall + 'px';
      frame.style.transform = 'translateY(' + detail.scrollTop * tall + 'px)';
    }
    detail.addEventListener('scroll', follow, { passive:true });
    window.addEventListener('resize', follow);
    // the logo and name stay put while the project scrolls (the owner asked; they used to go up
    // out of their masks past 80px)
    const blocks = detail.querySelectorAll('.view-title, .view-about');
    const rows = detail.querySelectorAll('.view-facts > div');
    const logo = detail.querySelector('.view-logo img');
    let moving = [];

    // a block of text as lines, each in a mask of its own, as they fall at this width; it
    // goes back to plain text once still, so it can wrap again if the window changes
    function split(block){
      if (block.querySelector('.view-line')) return block.querySelectorAll('.view-line');
      const text = block.textContent;
      block.textContent = '';
      const words = text.split(' ').map(function(word, i){
        const span = document.createElement('span');
        span.textContent = word;
        if (i) block.appendChild(document.createTextNode(' '));
        block.appendChild(span);
        return span;
      });
      const lines = [];
      words.forEach(function(word){
        const last = lines[lines.length - 1];
        if (last && last.top === word.offsetTop) last.words.push(word.textContent);
        else lines.push({ top:word.offsetTop, words:[word.textContent] });
      });
      block.setAttribute('data-text', text);
      block.textContent = '';
      lines.forEach(function(line){
        const mask = document.createElement('span'), inner = document.createElement('span');
        mask.className = 'view-mask';
        inner.className = 'view-line';
        inner.textContent = line.words.join(' ');
        mask.appendChild(inner);
        block.appendChild(mask);
      });
      return block.querySelectorAll('.view-line');
    }
    function unsplit(){
      blocks.forEach(function(block){
        if (block.hasAttribute('data-text')) block.textContent = block.getAttribute('data-text');
        block.removeAttribute('data-text');
      });
    }
    // what moves together, top to bottom: each line, and each row of the facts
    function groups(){
      const out = [];
      blocks.forEach(block => split(block).forEach(line => out.push([line])));
      rows.forEach(row => out.push(Array.prototype.slice.call(row.children)));
      out[0].push(logo);        // on the title's line
      return out;
    }
    function stop(){
      moving.forEach(a => a.cancel());
      moving = [];
    }
    function textIn(){
      groups().forEach(function(group, i){
        group.forEach(function(el){
          moving.push(el.animate([{ transform:'translateY(115%)' }, { transform:'none' }], {
            duration:TEXT_MS, delay:TEXT_AT_MS + i * TEXT_STEP_MS, easing:'cubic-bezier(0.16, 1, 0.3, 1)', fill:'backwards'
          }));
        });
      });
      moving.push(map.animate([{ opacity:0 }, { opacity:1 }], { duration:400, delay:TEXT_AT_MS, fill:'backwards' }));
      const these = moving;
      Promise.all(these.map(a => a.finished)).then(function(){
        if (moving === these){ moving = []; unsplit(); }
      }, function(){});
    }
    function textOut(){
      stop();
      const all = groups();
      all.forEach(function(group, i){
        group.forEach(function(el){
          moving.push(el.animate([{ transform:'none' }, { transform:'translateY(-115%)' }], {
            duration:TEXT_OUT_MS, delay:(all.length - 1 - i) * TEXT_OUT_STEP_MS, easing:'cubic-bezier(0.7, 0, 0.84, 0)', fill:'both'
          }));
        });
      });
      // and just behind the words, the map leaves by the left edge of the window
      moving.push(map.animate([{ transform:'none' }, { transform:'translateX(calc(-100% - 1.5rem))' }], {
        duration:MAP_OUT_MS, delay:MAP_OUT_AT_MS, easing:'cubic-bezier(0.7, 0, 0.84, 0)', fill:'both'
      }));
    }

    // each shot, from flat on its tile, tilted on the way, to flat in the column
    function fly(leaving){
      return Promise.all(shots.map(function(shot, i){
        const to = shot.el.getBoundingClientRect();
        // its frame, not the picture, which may be zoomed in it by a hover
        const from = shot.tile.querySelector('.view-media').getBoundingClientRect();
        const k = from.width / to.width, dx = from.left - to.left, dy = from.top - to.top;
        const at = (x, y, size, rx, ry, rz) => 'perspective(1400px) translate(' + x + 'px, ' + y + 'px) scale(' + size + ') rotateX(' + rx + 'deg) rotateY(' + ry + 'deg) rotateZ(' + rz + 'deg)';
        const frames = [at(dx, dy, k, 0, 0, 0), at(dx * 0.45, dy * 0.45, k + (1 - k) * 0.55, 8, -16, -3), at(0, 0, 1, 0, 0, 0)];
        if (leaving) frames.reverse();
        return shot.el.animate(frames.map(f => ({ transform:f })), {
          duration:leaving ? FLY_BACK_MS : FLY_MS, delay:i * STAGGER_MS, easing:'cubic-bezier(0.6, 0, 0.2, 1)', fill:'both'
        }).finished;
      }));
    }
    function show(){
      if (busy || open) return;
      open = detail;
      dim(null);
      history.pushState({ project:project }, '', '#' + project);
      own.forEach(tile => tile.classList.add('is-lifted'));
      dim(null);                // no hover zoom left on the tiles the screens land back on
      html.classList.add('view-open');
      detail.classList.add('is-on');
      detail.inert = false;
      detail.setAttribute('aria-hidden', 'false');
      detail.scrollTop = 0;
      follow();
      shots.forEach(function(shot){
        const video = shot.el.querySelector('video');
        if (!video || calm) return;
        const own = shot.tile.querySelector('video');
        video.currentTime = own.currentTime;
        video.play().catch(function(){});
        // the tile is hidden while its copy is out: no need to keep decoding it
        own.pause();
      });
      // and any video that's only here, from its start
      if (!calm) extras.forEach(function(extra){
        const video = extra.querySelector('video');
        if (video) video.play().catch(function(){});
      });
      if (calm) return;
      busy = true;
      hold(true);
      textIn();
      fly(false).then(function(){
        hold(false);
        busy = false;
        if (leaveAfter){ leaveAfter = false; hide(); }
      });
    }
    function hide(){
      if (busy || open !== detail) return;
      function done(){
        detail.classList.remove('is-on');
        detail.inert = true;
        detail.setAttribute('aria-hidden', 'true');
        own.forEach(tile => tile.classList.remove('is-lifted'));
        shots.forEach(function(shot){
          shot.el.getAnimations().forEach(a => a.cancel());
          const video = shot.el.querySelector('video');
          if (video) video.pause();
          // the tile, cued to the frame its copy landed on, plays on from there
          if (video && !calm) shot.tile.querySelector('video').play().catch(function(){});
        });
        extras.forEach(function(extra){
          const video = extra.querySelector('video');
          if (video){ video.pause(); video.currentTime = 0; }
        });
        open = null;
        busy = false;
        closing = false;
      }
      if (calm){ html.classList.remove('view-open'); done(); return; }
      busy = true;
      closing = true;
      html.classList.add('view-leaving');
      // the screens hold still on their way home, so the flight is only moving pictures, not
      // decoding videos under a tilt and over the blur as well; each tile, hidden, is cued to
      // its copy's frame meanwhile, so the handover on landing is seamless
      shots.forEach(function(shot){
        const video = shot.el.querySelector('video');
        if (!video) return;
        video.pause();
        shot.tile.querySelector('video').currentTime = video.currentTime;
      });
      extras.forEach(function(extra){
        const video = extra.querySelector('video');
        if (video) video.pause();
      });
      textOut();
      // while the words are still going: the frost lifts, the screens that are only here fade
      // rather than vanish, and the rest fly home over the lifting frost
      setTimeout(function(){
        html.classList.remove('view-open');
        extras.forEach(function(extra){
          moving.push(extra.animate([{ opacity:1 }, { opacity:0 }],
            { duration:EXTRAS_OUT_MS, easing:'ease-out', fill:'forwards' }));
        });
        fly(true).then(function(){
          stop();
          unsplit();
          done();
          // all home, [CLOSE] comes back last, sliding down from above the window
          html.classList.remove('view-leaving');
          if (closer) closer.animate([{ transform:'translateY(-110%)' }, { transform:'none' }],
            { duration:700, easing:'cubic-bezier(0.16, 1, 0.3, 1)' });
        });
      }, BACK_AT_MS);
    }
    detail.close = hide;
    detail.open = show;
    own.forEach(function(tile){
      tile.setAttribute('role', 'button');
      tile.setAttribute('tabindex', '0');
      tile.addEventListener('click', show);
      tile.addEventListener('keydown', function(e){
        if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); show(); }
      });
    });
    detail.addEventListener('click', function(e){
      if (!e.target.closest('.view-shot, .view-map')) leave();
    });
  });
  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape') leave();
  });
  window.addEventListener('popstate', function(){
    if (!open) return;
    closing = true;
    if (busy) leaveAfter = true;
    else open.close();
  });

  const asked = Array.prototype.find.call(document.querySelectorAll('.view-detail'), function(detail){
    return '#' + detail.getAttribute('data-project') === location.hash;
  });
  // from the grid, so that closing lands on the grid and not back in the project
  function openAsked(){
    history.replaceState(null, '', location.pathname);
    asked.open();
  }
  if (!html.classList.contains('view-intro')){
    if (asked) openAsked();
    return;
  }
  function rise(){
    const order = mixed(columns());
    if (order[0].indexOf(tiles[0]) >= 0 && order.length > 1) order.push(order.shift());
    html.classList.add('view-rising');
    stackRows();
    const rising = [];
    order.forEach(function(column, i){
      const below = drop(column);
      column.forEach(function(tile){
        rising.push(tile.animate([{ transform:'translateY(' + below + 'px)' }, { transform:'none' }],
          { duration:RISE_MS, delay:i * RISE_STEP_MS, easing:'cubic-bezier(0.4, 0, 0.1, 1)', fill:'backwards' }).finished);
      });
    });
    Promise.all(rising).then(function(){
      html.classList.remove('view-rising');
      unstackRows();
      if (asked) setTimeout(openAsked, ASKED_AFTER_MS);
    });
    html.classList.remove('view-intro');
    grid.querySelectorAll('video').forEach(function(video){ video.play().catch(function(){}); });
  }
  const ready = Array.prototype.map.call(grid.querySelectorAll('img, video'), function(media){
    if (media.tagName === 'IMG') return media.decode().catch(function(){});
    return new Promise(function(done){
      if (media.readyState >= 2) done();
      else media.addEventListener('loadeddata', done, { once:true });
    });
  });
  Promise.race([
    Promise.all(ready),
    new Promise(function(done){ setTimeout(done, WAIT_MS); })
  ]).then(rise);
})();

/* Home steps: in cold light, after long-exposure photographs of people walking past (blue-black
   figures in shoes, haloed in blue where they blur, light through frost going steel blue to
   the edges; each frame laid half over the last, so what moves smears). After the menu on
   fromanother.love: people walking over a frosted glass
   floor, watched from underneath it. Each is a jointed body walking (or now and then
   running) in 3D, worked out here in centimetres, and seen in perspective from an eye below
   the glass: what's pressed on the glass is full size, and the higher a part of the body,
   the smaller it is, the nearer the middle of the window it draws, and the more the frost
   blurs and pales it, so the legs rise from the feet as soft glowing columns towards a body
   that's only a haze. Shod: a shoe strikes on the heel, rolls flat, peels up from the heel
   and leaves off the toe; only what's on the glass presses dark, the sole's forepart and heel
   apart, the arch only a paler shadow, coming and going part by part. Legs go thin and thick as legs do; knees are
   solved from hip and ankle, the pelvis turns and sways, and the arms swing against the
   legs. Up to three walk at once, no two alike: each has their own pace, stride
   and turn of the foot, no two of their steps fall quite the same, and they wander a little
   on their way across the window, at any angle, from beyond one edge to beyond another.
   Header letters go white over a shadow, read from what's just been drawn. They wait, out
   of sight, while PLAYGROUND or CONTACT is open. With reduced motion they stand still
   mid-stride; without WebGL2 the page stays bare. */
(function(){
  const canvas = document.querySelector('.home-steps');
  if (!canvas) return;
  const html = document.documentElement;
  // the last frame kept, so each new one can be laid over it, half seen: a long exposure's blur
  const gl = canvas.getContext('webgl2', { alpha:false, depth:false, stencil:false, antialias:false, preserveDrawingBuffer:true });
  if (!gl) return;
  const WALKERS = 3;
  const LIMBS = 8;            // feet, arms, hips, trunk, shoulders, head (legs are drawn apart)
  const PX = 3;               // px to a centimetre, in a window 1440 wide
  const DEPTH = 140;          // cm the eye is below the glass
  // two ways of going. cycle: seconds for two steps; stride: cm covered in them; stance: how
  // much of its cycle a foot spends down; flat: when the sole has rolled flat; heelOff: when
  // the heel starts to leave; strike: rad, the toes up as the foot lands; push: rad, the heel
  // up as the toes leave; clear: cm the foot rises in mid-swing; kick: how early in the swing
  // it's highest; lead: how far of a stride the foot lands ahead of the body; track: cm each
  // foot falls to the side of the line; bob: cm the hips rise and fall (a runner's are
  // lowest on a foot, not highest); lean: cm the chest is ahead of the hips; then the arms.
  // A run has both feet off the glass between steps, lands nearer flat and under the body,
  // and kicks the swinging heel up behind
  const WALK = { cycle:[0.96, 1.18], stride:[165, 200], stance:0.62, flat:0.1, heelOff:0.4, strike:0.31,
    push:0.8, clear:7, kick:1, lead:0.24, track:7, toeOut:[0.18, 0.32], hip:84, bob:3, lean:2, swing:24, hand:78 };
  const RUN = { cycle:[0.68, 0.78], stride:[230, 280], stance:0.36, flat:0.05, heelOff:0.16, strike:0.1,
    push:0.95, clear:36, kick:0.7, lead:0.14, track:4, toeOut:[0.08, 0.2], hip:80, bob:-5, lean:5, swing:34, hand:98 };
  const RUNNERS = 0.3;        // how many of them run
  const FOOT = 30;            // cm, heel to toe
  const BALL = 0.68;          // where the ball of the foot is along it
  const ANKLE_UP = 8;
  const THIGH = 46, SHIN = 46;
  const KNEE = 1;             // how much of a knee's bend shows
  const HIP_WIDE = 9, TURN = 0.14, SWAY = 2.5;
  const SHOULDER = 142, SHOULDER_WIDE = 19;
  const REACH = 190;          // cm a body shows beyond its feet
  const BLUR_PER_PX = 0.22, BLUR_ON_GLASS = 3.6;   // the shader's PENUMBRA and FROST, for the box (reach)

  const VERTEX = `#version 300 es
    void main(){
      vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
    }`;
  const COMMON = `#version 300 es
    precision highp float;
    #define WALKERS ${WALKERS}
    #define LIMBS ${LIMBS}
    // cold light through frosted glass, after long-exposure photographs of people walking:
    // bright in the middle, going steel blue to the edges; the figures blue-black, haloed in a
    // cold blue where they blur
    const vec3 LIGHT = vec3(0.955, 0.966, 0.978);
    const vec3 EDGE = vec3(0.64, 0.7, 0.77);
    const vec3 HAZE = vec3(0.58, 0.66, 0.76);
    const vec3 INK = vec3(0.11, 0.16, 0.24);
    const vec3 DEEP = vec3(0.012, 0.018, 0.032);  // where the weight is
    const float PENUMBRA = 0.22;    // how much blur each px of height brings: frosted, so a lot, and the body melts into one (BLUR_PER_PX)
    const float FROST = 3.6;        // cm of blur even on the glass (BLUR_ON_GLASS)
    const float JOIN = 1.4;         // how softly the body's parts join: 1 adds them, higher nears the darkest; low, so a
                                    // leg runs on into its hip and its shoe with no seam or gap
    uniform vec4 uLimb[WALKERS * LIMBS * 3];  // its two ends on the glass; their heights, how solid and px to a cm; its form
    uniform vec4 uLeg[WALKERS * 2 * 4];       // ankle and hip as seen; the curve's pull at the knee and px to a cm; at ankle, pull and hip how high (as blur) and how near (as size), and how solid at each end
    uniform vec4 uFoot[WALKERS * 2];          // the end of the heel and of the toes, on the glass
    uniform vec4 uRaised[WALKERS * 2];        // how high heel, ball and toes are, and which way is in
    uniform vec4 uBox[WALKERS];               // all of a body's shadow, to skip the rest of the window
    uniform float uSize[WALKERS];             // a foot's length, 0 for nobody there
    uniform float uFade[WALKERS];             // how much of each shows, faded in and out at its walk's ends
    uniform float uHeight;                    // the window, in drawn pixels
    uniform float uRatio;                     // drawn pixels to a CSS pixel
    uniform vec2 uMid;                        // the middle of the window, in CSS px
    uniform float uZoom;                      // how big the glass shows (Home scroll zooms out)
    uniform float uInk;                       // how much of the shadows shows (gone as it does)
    uniform float uTrail;                     // how much of this frame goes over the last (1: all)
    out vec4 colour;

    float sq(float x){ return x * x; }   // pow() of a number below 0 is no number on some GPUs
    // a limb's shadow, whole at both ends, as the body joins its parts: as wide as its form
    // there, spread by its height and the frost, and paler for being spread
    float limb(vec2 p, vec4 ends, vec4 look, vec4 form){
      vec2 e = ends.zw - ends.xy;
      float past = dot(p - ends.xy, e) / max(dot(e, e), 1e-4);
      float along = clamp(past, 0.0, 1.0);
      vec2 gap = p - ends.xy - e * along;
      float wide = mix(form.x, form.y, along) + form.z * exp(-sq((along - form.w) / 0.28));
      float height = mix(look.x, look.y, along);
      float blur = PENUMBRA * height + FROST * look.w;
      float s2 = wide * wide + blur * blur;
      // darker the nearer the glass, as a leg is, so a lifted foot carries on from its ankle
      float solid = look.z * (1.0 + 1.2 * exp(-height / (look.w * 5.0)));
      return solid * wide * inversesqrt(s2) * exp(-dot(gap, gap) / (2.0 * s2));
    }
    // a leg is one curve from the ankle through the knee to the hip, thin and thick along it as
    // a leg is: a slim ankle, the calf bulging below a narrower knee, the thigh filling out
    // to the hip, so the knee bends rather than two pieces meeting there and doubling up. It's
    // drawn in short pieces, each fading in at its start and out at its end over its own
    // blur, the way the next fades in, so that between them they make exactly one whole
    const vec4 SHIN_FORM = vec4(2.8, 4.4, 1.8, 0.62);
    const vec4 THIGH_FORM = vec4(4.6, 8.0, 0.8, 0.55);
    const int PIECES = 8;
    float swell(vec4 form, float x){
      return mix(form.x, form.y, x) + form.z * exp(-sq((x - form.w) / 0.25));
    }
    float bez(vec3 k, float t){ return mix(mix(k.x, k.y, t), mix(k.y, k.z, t), t); }
    float leg(vec2 p, vec4 ends, vec4 bend, vec4 high, vec4 near){
      float ink = 0.0;
      vec2 a = ends.xy;
      float lift = high.x;
      for (int k = 1; k <= PIECES; k++){
        float t0 = float(k - 1) / float(PIECES), t1 = float(k) / float(PIECES);
        vec2 b = mix(mix(ends.xy, bend.xy, t1), mix(bend.xy, ends.zw, t1), t1);
        float rise = bez(high.xyz, t1);
        vec2 e = b - a;
        float span = max(length(e), 1e-3);
        float past = dot(p - a, e) / (span * span);
        float along = clamp(past, 0.0, 1.0);
        vec2 gap = p - a - e * along;
        float t = mix(t0, t1, along);
        float form = mix(swell(SHIN_FORM, clamp(t * 2.0, 0.0, 1.0)), swell(THIGH_FORM, clamp(t * 2.0 - 1.0, 0.0, 1.0)), smoothstep(0.42, 0.58, t));
        float wide = bend.z * bez(near.xyz, t) * form;
        float blur = PENUMBRA * mix(lift, rise, along) + FROST * bend.z;
        float r = inversesqrt(wide * wide + blur * blur);
        // whole at both ends: down into the foot and up into the hips
        float part = k == 1 ? 1.0 : smoothstep(-1.1, 1.1, past * span * r);
        if (k < PIECES) part -= smoothstep(-1.1, 1.1, (past - 1.0) * span * r);
        // and lighter down by the shoe, coming in up the shin: it meets the shoe and blends into
        // it without pooling into a shadow round it
        float solid = mix(high.w, near.w, smoothstep(0.2, 0.8, t)) * (0.5 + 0.5 * smoothstep(0.0, 0.32, t));
        ink += part * solid * wide * r * exp(-dot(gap, gap) * r * r / 2.0);
        a = b;
        lift = rise;
      }
      return ink;
    }
    // a smooth union: the nearer of two shapes, the seam between them rounded over k
    float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
    // how far outside an ellipse (roughly, in its smaller radius's units)
    float ell(vec2 q, vec2 c, vec2 r){ return (length((q - c) / r) - 1.0) * min(r.x, r.y); }
    float capsule(vec2 q, vec2 a, vec2 b, float r0, float r1){
      vec2 e = b - a;
      float t = clamp(dot(q - a, e) / dot(e, e), 0.0, 1.0);
      return length(q - a - e * t) - mix(r0, r1, t);
    }
    // a shoe's sole pressed on frosted glass, from below: the forepart a long dark oval with a
    // rounded toe, reaching a little past where the toes would be, the heel a smaller one
    // apart from it, and between them the waist, held off the glass by the arch, only a paler
    // shadow. All one colour, soft only at the edge; the heel leaving first as it lifts, the
    // toe last. Measured in foot lengths from the heel, y running towards the big toe's side
    float sole(vec2 p, vec4 ends, vec4 raised, float size){
      // nothing past a foot and a half from the heel (measured on the window: a shoe tipped up
      // looks short, and a bound in its own lengths would cut straight across it); asked
      // first, as it's cheap and most of the window is far from any foot
      vec2 off = p - (ends.xy + ends.zw) * 0.5;
      if (dot(off, off) > sq(1.5 * size)) return 0.0;
      vec2 axis = ends.zw - ends.xy;
      float span = max(dot(axis, axis), 1e-4);
      vec2 q = vec2(dot(p - ends.xy, axis) / span, dot(p - ends.xy, vec2(-axis.y, axis.x)) * inversesqrt(span) / size * raised.w);
      if (abs(q.y) > 0.9) return 0.0;
      // a shoe's curve: the outer edge bowing out a little, the toe turned in
      float arc = 0.05 * (sq((q.x - 0.5) / 0.5) - 0.6);
      vec2 qc = vec2(q.x, q.y - arc);
      // one smooth piece, a sneaker's sole: the forepart broad and fully rounded at the toe, the
      // heel rounded, and between them the waist, its outer edge near straight and its inner
      // one drawn in deep under the arch; the parts run into each other on smooth curves
      float fore = ell(qc, vec2(0.71, 0.01), vec2(0.3, 0.2));
      float heel = ell(qc, vec2(0.18, -0.01), vec2(0.18, 0.15));
      float waist = ell(qc, vec2(0.44, -0.045), vec2(0.26, 0.13));
      float shoe = smin(smin(fore, heel, 0.06), waist, 0.05);
      // how high each end is: the heel leaving first, the toe last; the sole stiff between
      float hHeel = raised.x, hFore = mix(raised.y, raised.z, 0.45);
      float h = mix(hHeel, hFore, smoothstep(0.15, 0.7, q.x));
      // a soft edge, feathering out into the leg's haze, without a ring of shadow round it;
      // softening more as it lifts
      float soft = 0.03 + 0.3 * h / size;
      float press = (1.0 - smoothstep(-soft * 0.6, soft * 1.4, shoe)) * exp(-h / (size * 0.12));
      return 1.6 * press;
    }
    float noise(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

    // the light, the frost and the dither over it, for ink as much shadow as there is here
    vec4 finish(float ink){
      ink *= uInk * 1.35;
      // the light: brightest a little above the middle, falling off to the edges and corners
      vec2 uv = gl_FragCoord.xy / vec2(uMid.x * 2.0 * uRatio, uHeight);
      float fall = smoothstep(0.25, 1.05, length((uv - vec2(0.5, 0.56)) * vec2(1.25, 1.0)));
      vec3 c = mix(LIGHT, EDGE, fall * 0.85);
      // the haze comes quickly and the figure darkens early, so a whole body reads, not only
      // what's pressed on the glass
      c = mix(c, HAZE, 1.0 - exp(-ink * 3.2));
      c = mix(c, INK, smoothstep(0.22, 0.95, ink));
      c = mix(c, DEEP, smoothstep(0.8, 1.9, ink));
      // the frost itself: a fine grain that stays put as the shadows pass behind it
      c *= 1.0 + (noise(floor(gl_FragCoord.xy / uRatio) * 1.37 + 3.1) - 0.5) * 0.022;
      // a triangular dither of two noises, so the long soft gradients don't band into steps
      return vec4(c + (noise(gl_FragCoord.xy) + noise(gl_FragCoord.xy + vec2(17.0, 59.0)) - 1.0) / 255.0, uTrail);
    }
  `;
  // all of it in one pass, at the screen's pixels: used where half-float targets can't be drawn to
  const FRAGMENT = COMMON + `
    void main(){
      vec2 p = vec2(gl_FragCoord.x, uHeight - gl_FragCoord.y) / uRatio;
      p = uMid + (p - uMid) / uZoom;
      float ink = 0.0;
      for (int i = 0; i < WALKERS; i++){
        vec4 box = uBox[i];
        if (uSize[i] <= 0.0 || p.x < box.x || p.y < box.y || p.x > box.z || p.y > box.w) continue;
        // one body, not pieces: wherever its parts meet, feet and legs, thighs, hips and trunk,
        // added up they'd pile into dark knots and show their seams; instead they're joined
        // softly, as one form, nearly the darkest of them there and no more. (max(): a
        // rounding below 0 would be no number at all to pow())
        float body = 0.0;
        for (int l = 0; l < LIMBS; l++){
          int at = (i * LIMBS + l) * 3;
          body += pow(max(limb(p, uLimb[at], uLimb[at + 1], uLimb[at + 2]), 0.0), JOIN);
        }
        for (int l = 0; l < 2; l++){
          int at = (i * 2 + l) * 4;
          body += pow(max(leg(p, uLeg[at], uLeg[at + 1], uLeg[at + 2], uLeg[at + 3]), 0.0), JOIN);
          body += pow(max(sole(p, uFoot[i * 2 + l], uRaised[i * 2 + l], uSize[i]), 0.0), JOIN);
        }
        ink += pow(body, 1.0 / JOIN) * uFade[i];
      }
      colour = finish(ink);
    }`;
  // first pass: the bodies alone (every part but the soles), each walker in a channel of its
  // own, on a small grid. Their shadows are all blur, never sharper than the frost (a few px
  // even on the glass), so a grid a third of the window's size, smoothly stretched back,
  // shows them whole for a ninth of the work, and a thirty-sixth of a Retina screen's
  const BODIES = COMMON + `
    void main(){
      vec2 p = vec2(gl_FragCoord.x, uHeight - gl_FragCoord.y) / uRatio;
      p = uMid + (p - uMid) / uZoom;
      vec4 bodies = vec4(0.0);
      for (int i = 0; i < WALKERS; i++){
        vec4 box = uBox[i];
        if (uSize[i] <= 0.0 || p.x < box.x || p.y < box.y || p.x > box.z || p.y > box.w) continue;
        float body = 0.0;
        for (int l = 0; l < LIMBS; l++){
          int at = (i * LIMBS + l) * 3;
          body += pow(max(limb(p, uLimb[at], uLimb[at + 1], uLimb[at + 2]), 0.0), JOIN);
        }
        for (int l = 0; l < 2; l++){
          int at = (i * 2 + l) * 4;
          body += pow(max(leg(p, uLeg[at], uLeg[at + 1], uLeg[at + 2], uLeg[at + 3]), 0.0), JOIN);
        }
        bodies[i] = body;
      }
      colour = bodies;
    }`;
  // second pass, at the screen's own pixels: what has to be sharp, the soles pressed on the
  // glass, the light and the grain, with the bodies from the small grid joined to them as
  // before (the same soft union, per walker)
  const FINAL = COMMON + `
    uniform sampler2D uBodies;
    uniform vec2 uCanvas;
    void main(){
      vec2 p = vec2(gl_FragCoord.x, uHeight - gl_FragCoord.y) / uRatio;
      p = uMid + (p - uMid) / uZoom;
      vec4 bodies = texture(uBodies, gl_FragCoord.xy / uCanvas);
      float ink = 0.0;
      for (int i = 0; i < WALKERS; i++){
        if (uSize[i] <= 0.0) continue;
        float body = max(bodies[i], 0.0);
        vec4 box = uBox[i];
        if (p.x >= box.x && p.y >= box.y && p.x <= box.z && p.y <= box.w){
          for (int l = 0; l < 2; l++) body += pow(max(sole(p, uFoot[i * 2 + l], uRaised[i * 2 + l], uSize[i]), 0.0), JOIN);
        }
        ink += pow(body, 1.0 / JOIN) * uFade[i];
      }
      colour = finish(ink);
    }`;

  function compile(type, source){
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }
  function link(fragment){
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    const at = name => gl.getUniformLocation(program, name);
    return { program:program, limb:at('uLimb'), leg:at('uLeg'), foot:at('uFoot'), raised:at('uRaised'), box:at('uBox'),
      size:at('uSize'), height:at('uHeight'), ratio:at('uRatio'), mid:at('uMid'), zoom:at('uZoom'), ink:at('uInk'),
      trail:at('uTrail'), fade:at('uFade'), bodies:at('uBodies'), canvas:at('uCanvas') };
  }
  // two passes where the bodies can be drawn small into a half-float grid (2026-12-20: the one
  // full-size pass cost an M2 ~64ms a frame on a Retina screen, ~23fps); else the one pass
  const SMALL = 3;                // the bodies' grid: one point to SMALL CSS px each way
  const twoPass = WALKERS <= 4 && !!gl.getExtension('EXT_color_buffer_float');
  const bodiesP = twoPass && link(BODIES), finalP = twoPass && link(FINAL);
  const oneP = (bodiesP && finalP) ? null : link(FRAGMENT);
  if (!oneP && !(bodiesP && finalP)) return;
  const grid = { tex:null, fbo:null, w:0, h:0 };
  if (!oneP){
    grid.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, grid.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    grid.fbo = gl.createFramebuffer();
  }
  gl.bindVertexArray(gl.createVertexArray());
  // each frame laid over the last by its own share (uTrail), the rest the last frame showing
  // (only the picture blends: the grid is drawn fresh each time)
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  let sharp = true;               // the next frame drawn whole: the first, and after a resize
  // how much of the glass shows and how dark its shadows are: Home scroll sets these
  canvas.view = { zoom:1, ink:1 };

  // drawn at the screen's own pixels (a Retina screen's two to a CSS pixel), so nothing is
  // stretched and soft from a smaller canvas
  function fit(){
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(innerWidth * ratio);
    canvas.height = Math.round(innerHeight * ratio);
    const look = function(u, w, h, r){
      gl.useProgram(u.program);
      gl.uniform1f(u.height, h);
      gl.uniform1f(u.ratio, r);
      gl.uniform2f(u.mid, innerWidth / 2, innerHeight / 2);
      if (u.canvas) gl.uniform2f(u.canvas, w, h);
      if (u.bodies) gl.uniform1i(u.bodies, 0);
    };
    if (oneP) look(oneP, canvas.width, canvas.height, ratio);
    else {
      grid.w = Math.max(1, Math.ceil(innerWidth / SMALL));
      grid.h = Math.max(1, Math.ceil(innerHeight / SMALL));
      gl.bindTexture(gl.TEXTURE_2D, grid.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, grid.w, grid.h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, grid.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, grid.tex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      // the grid's own scale: its points to a CSS px, each way
      look(bodiesP, grid.w, grid.h, grid.w / innerWidth);
      look(finalP, canvas.width, canvas.height, ratio);
    }
    sharp = true;
  }


  const between = (a, b) => a + Math.random() * (b - a);
  const smooth = t => t * t * (3 - 2 * t);
  const clamp01 = t => Math.min(1, Math.max(0, t));
  const mix = (a, b, t) => a + (b - a) * t;
  const add = (a, b, by) => a.map((v, n) => v + b[n] * by);
  const length = a => Math.hypot(a[0], a[1], a[2]);

  // a straight line through somewhere in the window, from beyond one edge to beyond another
  function walk(from){
    const px = PX * between(0.9, 1.1) * innerWidth / 1440;
    const angle = between(0, Math.PI * 2);
    const way = [Math.cos(angle), Math.sin(angle)];
    // the glass as much of it shows now (zoomed out, more than the window), so they always
    // come in from beyond what's seen
    const z = canvas.view.zoom, size = [innerWidth / z, innerHeight / z];
    const lo = [(innerWidth - size[0]) / 2, (innerHeight - size[1]) / 2];
    const rel = [between(0.1, 0.9) * size[0], between(0.15, 0.9) * size[1]];
    const through = [lo[0] + rel[0], lo[1] + rel[1]];
    const ahead = Math.min(...[0, 1].map(n => way[n] > 0 ? (size[n] - rel[n]) / way[n] : -rel[n] / (way[n] || 1e-6)));
    const behind = Math.min(...[0, 1].map(n => way[n] > 0 ? rel[n] / way[n] : (rel[n] - size[n]) / (way[n] || 1e-6)));
    const margin = REACH * px;
    const gait = Math.random() < RUNNERS ? RUN : WALK;
    return {
      from:from,
      zoom:z,
      px:px,
      gait:gait,
      seed:between(0, 100),
      stride:between(gait.stride[0], gait.stride[1]),
      cycle:between(gait.cycle[0], gait.cycle[1]),
      toeOut:between(gait.toeOut[0], gait.toeOut[1]),
      drift:between(6, 26),
      way:way,
      side:[-way[1], way[0]],
      start:[through[0] - way[0] * (behind + margin), through[1] - way[1] * (behind + margin)],
      length:behind + ahead + margin * 2
    };
  }
  // how much smaller a thing this high looks to the eye below the glass
  const near = height => DEPTH / (DEPTH + Math.max(0, height));
  // from [along the line, to its side, height], in cm, to where the eye below the glass sees
  // it, in px: the higher, the nearer the middle of the window
  function cast(w, p){
    const side = p[1] + w.drift * Math.sin(p[0] * 0.012 + w.seed);   // their wandering
    const x = w.start[0] + (w.way[0] * p[0] + w.side[0] * side) * w.px;
    const y = w.start[1] + (w.way[1] * p[0] + w.side[1] * side) * w.px;
    // zoomed out (Home scroll), a walker is far out on the glass, and the full pull to the
    // middle would stretch the body out towards it: the pull goes with the zoom, so a body
    // keeps its shape at any zoom and only gets smaller
    const s = 1 - canvas.view.zoom * (1 - near(p[2]));
    return [innerWidth / 2 + (x - innerWidth / 2) * s, innerHeight / 2 + (y - innerHeight / 2) * s];
  }
  // the same small difference every time for a given step of a given walker, from -1 to 1
  function shake(w, n){
    const x = Math.sin((n + w.seed) * 127.1) * 43758.5453;
    return (x - Math.floor(x)) * 2 - 1;
  }

  // foot 0 or 1, its cycle having reached this far: heel, toes and ankle
  function foot(w, which, cycle){
    const g = w.gait;
    const turn = cycle + which * 0.5;
    const k = Math.floor(turn), u = turn - k;
    const plant = n => (n - which * 0.5 + g.lead) * w.stride + shake(w, n * 2 + which) * 3;
    const track = n => g.track + shake(w, n * 2 + which + 0.5) * 1.8;
    const peelAlong = plant(k) + BALL * FOOT * (1 - Math.cos(g.push));
    const peelHeight = BALL * FOOT * Math.sin(g.push);
    let along, height, pitch, wide = track(k);
    if (u < g.flat){ along = plant(k); height = 0; pitch = g.strike * (1 - smooth(u / g.flat)); }
    else if (u < g.heelOff){ along = plant(k); height = 0; pitch = 0; }
    else if (u < g.stance){
      // over the ball of the foot, which stays where it is
      pitch = -g.push * smooth((u - g.heelOff) / (g.stance - g.heelOff));
      along = plant(k) + BALL * FOOT * (1 - Math.cos(pitch));
      height = BALL * FOOT * Math.sin(-pitch);
    } else {
      // a runner's foot rises first, behind, and only then comes through
      const v = (u - g.stance) / (1 - g.stance);
      along = mix(peelAlong, plant(k + 1), smooth(Math.pow(v, 2 - g.kick)));
      height = peelHeight * (1 - v) * (1 - v) + g.clear * Math.sin(Math.PI * Math.pow(v, g.kick)) * (1 - 0.4 * v);
      pitch = mix(-g.push, g.strike, smooth(v));
      wide = mix(track(k), track(k + 1), smooth(v));
    }
    const out = which ? 1 : -1;
    const c = Math.cos(pitch), s = Math.sin(pitch);
    // toes turned out a little
    const at = by => [along + FOOT * by * c, out * (wide + FOOT * by * w.toeOut), Math.max(0, height + FOOT * by * s)];
    return {
      out:out,
      heel:at(0),
      ball:at(BALL),
      toes:at(1),
      ankle:[along + FOOT * 0.2 * c - ANKLE_UP * s, out * wide, height + FOOT * 0.2 * s + ANKLE_UP * c]
    };
  }
  // the knee between a hip and an ankle, bending the way the body is going
  function knee(hip, ankle){
    const reach = add(ankle, hip, -1);
    const d = Math.min(length(reach), THIGH + SHIN - 0.01);
    const down = reach.map(v => v / (length(reach) || 1));
    const a = (THIGH * THIGH - SHIN * SHIN + d * d) / (2 * d);
    const bend = Math.sqrt(Math.max(0, THIGH * THIGH - a * a));
    const forward = add([1, 0, 0], down, -down[0]);
    return add(add(hip, down, a), forward, KNEE * bend / (length(forward) || 1));
  }

  const limbs = new Float32Array(WALKERS * LIMBS * 12);
  const legs = new Float32Array(WALKERS * 2 * 16);
  const soles = new Float32Array(WALKERS * 8);
  const raised = new Float32Array(WALKERS * 8);
  const boxes = new Float32Array(WALKERS * 4);
  const sizes = new Float32Array(WALKERS);
  // each walker faded in over the first of its way and out over the last, so that wherever
  // its way starts and ends (zoomed out, that can be in sight), it never just appears or goes
  const fades = new Float32Array(WALKERS);
  const FADE_ENDS = 0.18;
  // the form of a limb, in cm: wide at each end, and what it swells by, and where (a leg's
  // is in the shader)
  const SMUDGE = [3.5, 4.5, 0, 0.5];      // as broad as the foot, which it is
  const HIPS = [7, 7, 0, 0.5], TRUNK = [8, 11, -1.5, 0.4], YOKE = [5, 5, 0, 0.5], ARM = [3, 2, 0.8, 0.25], HEAD = [5, 6, 1, 0.5];
  function place(w, i, now){
    const seconds = (now - w.from) / 1000;
    const cycle = seconds / w.cycle + 0.02 * Math.sin(seconds * 0.9 + w.seed);   // never quite even
    const along = cycle * w.stride;
    const swing = Math.PI * 2 * cycle;
    const g = w.gait;
    const pelvis = [along, -SWAY * Math.sin(swing), g.hip - g.bob * Math.cos(swing * 2)];
    const turn = TURN * Math.cos(swing);
    const chest = [along + g.lean, pelvis[1] * 0.5, SHOULDER - (84 - g.hip) - g.bob * Math.cos(swing * 2)];
    let slot = i * LIMBS, left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    // the box round all of a body's shadow, which the shader skips outside of, wide enough that
    // the blur has faded to nothing by its edge, however high a part is: 3.2 of its spread (the
    // shader's PENUMBRA and FROST) and a broad limb's width beyond it. Any less and a body's
    // haze is cut off along a straight line, and is dropped as out of sight while it still shows
    function reach(from, to, height){
      const spread = 3.2 * (BLUR_PER_PX * height * w.px + BLUR_ON_GLASS * w.px) + 12 * w.px;
      left = Math.min(left, from[0] - spread, to[0] - spread);
      right = Math.max(right, from[0] + spread, to[0] + spread);
      top = Math.min(top, from[1] - spread, to[1] - spread);
      bottom = Math.max(bottom, from[1] + spread, to[1] + spread);
    }
    // the further up, the smaller it looks, and its blur with it
    function stroke(a, b, form, solid){
      const from = cast(w, a), to = cast(w, b), sa = near(a[2]), sb = near(b[2]);
      limbs.set([from[0], from[1], to[0], to[1], a[2] * w.px * sa, b[2] * w.px * sb, solid, w.px,
        form[0] * w.px * sa, form[1] * w.px * sb, form[2] * w.px * (sa + sb) / 2, form[3]], slot * 12);
      slot++;
      reach(from, to, Math.max(a[2], b[2]));
    }
    const hips = [], shoulders = [];
    [foot(w, 0, cycle), foot(w, 1, cycle)].forEach(function(f, n){
      const hip = [pelvis[0] + f.out * -HIP_WIDE * Math.sin(turn), pelvis[1] + f.out * HIP_WIDE, pelvis[2]];
      // the curve's pull, set so that it passes through the knee, as seen, halfway along;
      // how high (as blur) and how near (as size) go along it the same way
      const joint = knee(hip, f.ankle);
      const from = cast(w, f.ankle), by = cast(w, joint), to = cast(w, hip);
      const pull = (a, b, c) => 2 * b - (a + c) / 2;
      const blur = p3 => p3[2] * w.px * near(p3[2]);
      legs.set([from[0], from[1], to[0], to[1],
        pull(from[0], by[0], to[0]), pull(from[1], by[1], to[1]), w.px, 0,
        blur(f.ankle), pull(blur(f.ankle), blur(joint), blur(hip)), blur(hip), 0.55,
        near(f.ankle[2]), pull(near(f.ankle[2]), near(joint[2]), near(hip[2])), near(hip[2]), 0.44], (i * 2 + n) * 16);
      reach(from, to, hip[2]);
      reach(by, by, joint[2]);
      // the foot off the glass once had a smudge of its own here; in shoes it only ever poked out
      // of the sole, so it's drawn at nothing (its slot kept): the sole's own blur does it now
      stroke(f.heel, f.toes, SMUDGE, 0);
      // the print is the whole foot laid flat on the glass under its ball, never the heel and
      // toes where they are: rolling over the ball, the heel rises and the toes tip down,
      // which would squeeze the print shorter, as if it folded in half. A foot bends at the
      // ball and its heel just leaves the glass; only the heights say what's still down
      const flat = by => [f.ball[0] + FOOT * (by - BALL), f.ball[1] + f.out * FOOT * (by - BALL) * w.toeOut, 0];
      const heel = cast(w, flat(0)), toes = cast(w, flat(1));
      soles.set([heel[0], heel[1], toes[0], toes[1]], (i * 2 + n) * 4);
      raised.set([f.heel[2] * w.px, f.ball[2] * w.px, f.toes[2] * w.px, -f.out], (i * 2 + n) * 4);
      // each arm goes with the other leg, and the shoulders turn against the hips
      const shoulder = [chest[0] + f.out * SHOULDER_WIDE * Math.sin(turn), chest[1] + f.out * SHOULDER_WIDE, chest[2]];
      stroke(shoulder, [chest[0] + f.out * g.swing * Math.cos(swing), shoulder[1] + f.out * 3, g.hand], ARM, 0.22);
      hips.push(hip);
      shoulders.push(shoulder);
    });
    stroke(hips[0], hips[1], HIPS, 0.26);
    stroke(pelvis, chest, TRUNK, 0.26);
    stroke(shoulders[0], shoulders[1], YOKE, 0.16);
    stroke([chest[0], chest[1], chest[2] + 10], [chest[0], chest[1], chest[2] + 28], HEAD, 0.16);
    boxes.set([left, top, right, bottom], i * 4);
    sizes[i] = FOOT * w.px;
    const u = clamp01(along * w.px / w.length);
    fades[i] = smooth(clamp01(u / FADE_ENDS)) * smooth(clamp01((1 - u) / FADE_ENDS));
    return along * w.px > w.length;
  }
  // the blur: each frame over the last by 1 - e^(-dt / 14ms), so it's the same at any rate;
  // short, only a trace, so what moves smears softly rather than beading into copies of itself
  function paint(dt){
    const trail = sharp || !dt ? 1 : 1 - Math.exp(-dt / 14);
    sharp = false;
    const ink = canvas.view.ink;
    if (oneP){
      gl.viewport(0, 0, canvas.width, canvas.height);
      send(oneP, true, true);
      gl.uniform1f(oneP.trail, trail);
      gl.uniform1f(oneP.ink, ink);
      gl.enable(gl.BLEND);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return;
    }
    // the bodies, small, fresh
    send(bodiesP, true, false);
    gl.bindFramebuffer(gl.FRAMEBUFFER, grid.fbo);
    gl.viewport(0, 0, grid.w, grid.h);
    gl.disable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // the picture, at the screen's pixels, over the last frame by its share
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    send(finalP, false, true);
    gl.uniform1f(finalP.trail, trail);
    gl.uniform1f(finalP.ink, ink);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, grid.tex);
    gl.enable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // the walkers as they are now, to a program: the bodies' parts and/or the soles
  function send(u, body, feet){
    gl.useProgram(u.program);
    if (body){ gl.uniform4fv(u.limb, limbs); gl.uniform4fv(u.leg, legs); }
    if (feet){ gl.uniform4fv(u.foot, soles); gl.uniform4fv(u.raised, raised); gl.uniform1fv(u.fade, fades); }
    gl.uniform4fv(u.box, boxes);
    gl.uniform1fv(u.size, sizes);
    gl.uniform1f(u.zoom, canvas.view.zoom);
  }


  // header letters over a shadow go white: the green of what's just been drawn tells,
  // red having next to none. Only worth reading while a shadow reaches the header. A read
  // doesn't wait for the picture (that stalled the page 15-100ms a time): it's queued behind
  // the frame into a buffer on the GPU, and taken a frame or two later, when it's in (collect).
  // Two reads: the header's whole strip for the letters, every third frame, and just the
  // logo's own patch, every frame, so its white keeps up with the shadow under it (the strip
  // each frame cost ~2ms to copy out)
  const header = document.querySelector('header');
  function reader(){ return { pbo:null, fence:null, data:null, at:null }; }
  const wide = reader(), small = reader();
  // read the canvas's rectangle x, top, w, h (canvas pixels, from the top) into rd
  function ask(rd, x, top, w, h){
    if (rd.fence || w <= 0 || h <= 0) return;      // one read at a time each
    rd.pbo = rd.pbo || gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, rd.pbo);
    if (!rd.data || rd.data.length !== w * h * 4){
      rd.data = new Uint8Array(w * h * 4);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, rd.data.length, gl.STREAM_READ);
    }
    gl.readPixels(x, canvas.height - top - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    rd.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    rd.at = { x:x, top:top, w:w, h:h, H:canvas.height, ratio:canvas.width / innerWidth };
  }
  // whether rd's read is in (and still fits the canvas): its pixels then in rd.data
  function take(rd){
    if (!rd.fence) return false;
    const state = gl.clientWaitSync(rd.fence, 0, 0);
    if (state === gl.TIMEOUT_EXPIRED) return false;
    gl.deleteSync(rd.fence);
    rd.fence = null;
    if (state === gl.WAIT_FAILED || rd.at.H !== canvas.height || rd.data.length !== rd.at.w * rd.at.h * 4) return false;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, rd.pbo);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, rd.data);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    return true;
  }
  // the green at canvas pixel X, Y (from the top) in rd's read; outside it, the paper's
  function green(rd, X, Y){
    const a = rd.at, i = X - a.x, j = a.top + a.h - 1 - Y;
    return i < 0 || i >= a.w || j < 0 || j >= a.h ? 255 : rd.data[(j * a.w + i) * 4 + 1];
  }

  function readWide(){
    const ratio = canvas.width / innerWidth;
    ask(wide, 0, 0, canvas.width, Math.min(canvas.height, Math.ceil(header.getBoundingClientRect().bottom * ratio)));
  }
  function letters(){
    const ratio = wide.at.ratio;
    let all = Array.prototype.filter.call(header.querySelectorAll('.home-ch, #bkk-time > [aria-hidden], .time-badge .dot'),
      el => !el.closest('.home-logo'));
    if (all.length < 2) all = header.querySelectorAll('.home-name:not(.home-logo), .home-nav, #bkk-time, .time-badge .dot');
    all.forEach(function(el){
      const r = el.getBoundingClientRect();
      const g = green(wide, Math.round((r.left + r.right) / 2 * ratio), Math.round((r.top + r.bottom) / 2 * ratio));
      if (el._over ? g > 120 : g < 90){
        el._over = !el._over;
        el.style[el.classList.contains('dot') ? 'backgroundColor' : 'color'] = el._over ? '#fff' : '';
      }
    });
  }

  // the logo's V and C go white pixel by pixel, not whole: each has a canvas laid in it
  // (style.css .logo-light), white where the glass behind is dark and clear where it's light,
  // cut to the piece's shape by the piece's own mask, so a shadow crossing the mark splits it
  // down the shadow's edge and every part of it reads
  const marks = Array.prototype.map.call(header.querySelectorAll('.home-logo .home-ch'), function(piece){
    const light = document.createElement('canvas');
    light.className = 'logo-light';
    light.setAttribute('aria-hidden', 'true');
    piece.appendChild(light);
    return { piece:piece, light:light, pen:light.getContext('2d'), image:null, lit:false };
  });
  function readMark(){
    if (!marks.length) return;
    const ratio = canvas.width / innerWidth;
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    marks.forEach(function(m){
      const q = m.piece.getBoundingClientRect();
      l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom);
    });
    const x = Math.max(0, Math.floor(l * ratio)), top = Math.max(0, Math.floor(t * ratio));
    ask(small, x, top, Math.min(canvas.width, Math.ceil(r * ratio)) - x, Math.min(canvas.height, Math.ceil(b * ratio)) - top);
  }
  function mark(){
    const dpr = window.devicePixelRatio || 1, ratio = small.at.ratio;
    marks.forEach(function(m){
      const q = m.piece.getBoundingClientRect();
      const pw = Math.max(1, Math.round(q.width * dpr)), ph = Math.max(1, Math.round(q.height * dpr));
      if (m.light.width !== pw || m.light.height !== ph || !m.image){
        m.light.width = pw; m.light.height = ph;
        m.image = m.pen.createImageData(pw, ph);
        m.lit = true;               // a new canvas: put it down whatever it holds
      }
      const px = m.image.data;
      let any = false;
      for (let j = 0; j < ph; j++){
        const Y = Math.floor((q.top + (j + 0.5) / dpr) * ratio);
        for (let i = 0; i < pw; i++){
          // white below mid-grey (where white and ink read as well as each other), ink above,
          // and a short blend between so the split follows the shadow's soft edge
          const u = Math.min(1, Math.max(0, (138 - green(small, Math.floor((q.left + (i + 0.5) / dpr) * ratio), Y)) / 36));
          const a = Math.round(255 * u * u * (3 - 2 * u));
          const k = (j * pw + i) * 4;
          px[k] = px[k + 1] = px[k + 2] = 255;
          px[k + 3] = a;
          if (a) any = true;
        }
      }
      if (any || m.lit) m.pen.putImageData(m.image, 0, 0);
      m.lit = any;
    });
  }

  function collect(){
    if (take(wide)) letters();
    if (take(small)) mark();
  }
  // a still frame's reads (reduced motion): looked for each frame till they're in
  function settle(left){
    collect();
    if ((wide.fence || small.fence) && left > 0) requestAnimationFrame(function(){ settle(left - 1); });
  }

  fit();
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const walkers = [];
  const begun = performance.now();
  for (let i = 0; i < WALKERS; i++) walkers.push(walk(begun + i * between(1200, 1900)));
  if (calm){
    // the middle of the walk, whichever line it is
    const still = () => { walkers.forEach(function(w, i){ place(w, i, w.from + w.length / 2 / w.px / w.stride * w.cycle * 1000); }); paint(); readWide(); readMark(); settle(60); };
    still();
    window.addEventListener('resize', function(){ fit(); still(); });
    return;
  }
  window.addEventListener('resize', fit);
  // whether any of a body's shadow is on the glass as much of it shows at zoom z
  function seen(i, z){
    const mx = innerWidth / 2, my = innerHeight / 2;
    const b = boxes.subarray ? boxes.subarray(i * 4, i * 4 + 4) : boxes.slice(i * 4, i * 4 + 4);
    return !(b[2] < mx - mx / z || b[0] > mx + mx / z || b[3] < my - my / z || b[1] > my + my / z);
  }
  // their own clock, stopped while they're hidden, so they carry on from where they were;
  // a long gap between frames (a hidden tab) doesn't count either
  let clock = begun, last = begun, tick = 0, reached = false;
  (function frame(now){
    requestAnimationFrame(frame);
    const passed = Math.min(now - last, 100);
    last = now;
    // hidden, or home panned away to another room ("Space"): they wait
    // (and while the preloader's letters grow over the black, html.preload-hold)
    if (html.classList.contains('steps-off') || html.classList.contains('away') || html.classList.contains('preload-hold')) return;
    clock += passed;
    // one who set off across glass zoomed further out than it now shows has far to go, out of
    // sight: once out of sight, start again, across the glass as it shows now
    const z = canvas.view.zoom;
    walkers.forEach(function(w, i){
      sizes[i] = 0;             // not on the glass yet, or waiting
      if (clock < w.from){
        if (Math.abs(w.zoom - z) > 0.05 * z) walkers[i] = walk(w.from);
        return;
      }
      if (place(w, i, clock)){ walkers[i] = walk(clock + between(200, 1600)); return; }
      if (w.zoom < z * 0.7 && !seen(i, z)){ sizes[i] = 0; walkers[i] = walk(clock + between(200, 1600)); }
    });
    paint(passed);
    collect();
    // the header's up out of sight (Home scroll), and not called back down: no need to read the
    // glass then; once more after it's down, to put the letters and the logo right
    if (html.classList.contains('home-scrolled') && !html.classList.contains('home-peek')){ reached = true; return; }
    const reach = header.getBoundingClientRect().bottom;
    const near = walkers.some((w, i) => sizes[i] > 0 && boxes[i * 4 + 1] < reach);
    if (near || reached){             // and once more after, to put them back
      readMark();
      if (!near || ++tick % 3 === 0) readWide();
    }
    reached = near;
  })(begun);
})();

/* Playground and Work pop-ups (home): one of the pop-ups above, so a click or Enter on
   PLAYGROUND or WORK opens it in place, but unlike them only CLOSE or Esc shuts it: no
   click inside reaches the pop-ups' click-anywhere handler but CLOSE's. This adds
   what's also its own: the list's CLOSE stands where the word that opened it
   stands, wherever the header's spacing has put it, so the word reads as turning
   into CLOSE (the swap itself is CSS, on aria-expanded); one OPEN PROJECT and one
   box of logos serve every project, gliding to the hovered line rather than
   masking out and in again, with a short wait on leaving a line so the gap
   between two lines doesn't count as leaving; panel.exit sends the words up out
   of their masks before the blur fades. VIEW ALL leaves in style, and so do the
   projects, which have no pages yet and go to the same place: the words and the header
   go up out of their masks, the window fades to stone, and the page, stone itself,
   comes up from there. Reduced motion: no exit
   to wait for, and no fade. */
document.querySelectorAll('.play-pop').forEach(function(panel){
  const opener = document.querySelector('[aria-controls="' + panel.id + '"]');
  if (!opener) return;
  const list = panel.querySelector('.play-list');
  const movers = panel.querySelectorAll('.play-open, .play-logos');
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EXIT_MS = 620;      // the last word's delay and travel
  const FADE_MS = 600;      // .whois's fade, with a little to spare
  const LEAVE_MS = 120;     // long enough to cross the gap between two lines
  let active = null;        // the project line OPEN PROJECT is on
  let leaving = null;

  function place(){
    const r = opener.getBoundingClientRect();
    panel.querySelectorAll('.play-list').forEach(function(el){
      el.style.setProperty('--play-x', r.left + 'px');
      el.style.top = r.top + 'px';
    });
  }
  opener.addEventListener('click', place);
  window.addEventListener('resize', place);

  function moveTo(row){
    movers.forEach(function(el){
      const y = row.offsetTop + (row.offsetHeight - el.offsetHeight) / 2;
      el.style.transform = 'translateY(' + y + 'px)';
    });
  }
  function showProject(name){
    panel.querySelectorAll('.is-project').forEach(function(row){
      row.classList.toggle('is-active', row.getAttribute('data-logo') === name);
    });
    panel.querySelectorAll('.play-open').forEach(function(el){
      el.classList.toggle('is-on', name !== null);
    });
    panel.querySelectorAll('.play-logo').forEach(function(img){
      img.classList.toggle('is-on', img.getAttribute('data-name') === name);
    });
  }
  function show(row){
    clearTimeout(leaving);
    if (row === active) return;
    if (!active){
      // arriving from nowhere: be on the line already, then open the mask
      movers.forEach(function(el){ el.style.transition = 'none'; });
      moveTo(row);
      movers[0].getBoundingClientRect();
      movers.forEach(function(el){ el.style.transition = ''; });
    }
    moveTo(row);
    showProject(row.getAttribute('data-logo'));
    active = row;
  }
  function clear(){
    showProject(null);
    active = null;
  }
  function hide(){
    clearTimeout(leaving);
    leaving = setTimeout(clear, LEAVE_MS);
  }
  list.querySelectorAll('.is-project').forEach(function(row){
    row.addEventListener('mouseenter', function(){ show(row); });
    row.addEventListener('mouseleave', hide);
    row.addEventListener('focus', function(){ show(row); });
    row.addEventListener('blur', hide);
  });

  panel.exit = function(){
    hide();
    if (calm) return Promise.resolve();
    panel.classList.add('is-leaving');
    // the words stay above their masks until the layer has faded away
    setTimeout(function(){ panel.classList.remove('is-leaving'); }, EXIT_MS + FADE_MS);
    return new Promise(function(done){ setTimeout(done, EXIT_MS); });
  };

  let fade = null;
  function viewAll(href){
    if (fade) return;
    fade = document.createElement('div');
    fade.className = 'view-fade';
    document.documentElement.classList.add('view-all');
    panel.exit().then(function(){
      document.body.appendChild(fade);
      fade.animate([{ opacity:0 }, { opacity:1 }], { duration:400, easing:'ease-in-out', fill:'forwards' }).finished.then(function(){
        window.location.href = href;
      });
    });
  }
  // back again from the browser's memory of the page, covered and all
  window.addEventListener('pageshow', function(e){
    if (!e.persisted || !fade) return;
    fade.remove();
    fade = null;
    document.documentElement.classList.remove('view-all');
  });

  panel.addEventListener('click', function(e){
    if (e.target.closest('button.play-item')) return;
    e.stopPropagation();
    const all = e.target.closest('a.play-item');
    if (all && !calm && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey){
      e.preventDefault();
      viewAll(all.href);
    }
  });
});

/* About pixels (home): after cipher.tv's about. When ABOUT opens, black pixel
   blocks (18px cells) build up from every side and corner of the window
   inward, each block simply appearing in its own place (flat: nothing travels,
   so it never reads as a zoom), outer ones first with a little randomness,
   and fill the window up to a ragged, tilted oval round the bio and the
   drawing, which stay on the light frosted page in
   the opening (no block ever lands on the words or the face). After that,
   every 0.3s, eight blocks along the ragged edge change, some going and some
   coming, so the edge keeps flickering. Closing (panel.exit, called by the pop-up code) takes them
   away in reverse, the ones nearest the text first, back out to the edges,
   before the pop-up fades. Reduced motion: the blocks are simply there, and
   leave at once. */
(function(){
  const panel = document.getElementById('whois');
  const canvas = panel && panel.querySelector('.whois-pixels');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CELL = 18, PAD = 90, CORE = 48, TILT = -12 * Math.PI / 180, COLOUR = '#0b0b0b';
  const OPEN = 0.85, EDGE = 1.15;            // the opening, and its ragged band, in oval radii
  const IN_MS = 900, OUT_MS = 600, JITTER = 0.3, FLIPS = 8, FLIP_MS = 300;
  let cells = [], edge = [], raf = 0, timer = 0, ratio = 1, level = 0, index = new Map();

  // the bio, the availability line and the drawing, in layout coordinates
  // (offset* ignores the pop-in transform)
  function content(){
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    panel.querySelectorAll('.whois-bio, .whois-note, .whois-avatar').forEach(function(el){
      let x = 0, y = 0, n = el;
      while (n && n !== panel){ x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
      l = Math.min(l, x); t = Math.min(t, y); r = Math.max(r, x + el.offsetWidth); b = Math.max(b, y + el.offsetHeight);
    });
    return { l:l, t:t, r:r, b:b };
  }
  // a block in the ragged band is there more often the further out it sits
  function roll(c){ return Math.random() < (c.r - OPEN) / (EDGE - OPEN); }
  function build(){
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    const W = panel.clientWidth, H = panel.clientHeight;
    canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio);
    const box = content();
    const cx = (box.l + box.r) / 2, cy = (box.t + box.b) / 2;
    const a = (box.r - box.l) / 2 * 1.25 + PAD, b = (box.b - box.t) / 2 * 1.6 + PAD;
    const cos = Math.cos(TILT), sin = Math.sin(TILT);
    cells = []; edge = [];
    // the grid is anchored on the opening's centre so it sits square on the text
    const x0 = cx - Math.ceil(cx / CELL) * CELL, y0 = cy - Math.ceil(cy / CELL) * CELL;
    panel.pixelGrid = { x0:x0, y0:y0, cell:CELL };   // "About face" puts its burst's pixels on it
    index = new Map();
    for (let y = y0; y < H; y += CELL){
      for (let x = x0; x < W; x += CELL){
        const mx = x + CELL / 2, my = y + CELL / 2;
        if (x + CELL > box.l - CORE && x < box.r + CORE && y + CELL > box.t - CORE && y < box.b + CORE) continue;
        const dx = mx - cx, dy = my - cy;
        const u = dx * cos + dy * sin, v = -dx * sin + dy * cos;
        const r = Math.hypot(u / a, v / b);
        if (r < OPEN) continue;
        // when it turns up: by how far in from the nearest edge of the window
        // it sits (0 at the edge), loosened a little so the front is ragged
        const inward = Math.min(mx, W - mx, my, H - my) / (Math.min(W, H) / 2);
        const c = { x:x, y:y, r:r, k:Math.min(inward, 1) * (1 - JITTER) + Math.random() * JITTER };
        c.on = r >= EDGE || roll(c);
        cells.push(c);
        index.set(Math.round((x - x0) / CELL) + ',' + Math.round((y - y0) / CELL), c);
        if (r < EDGE) edge.push(c);
      }
    }
  }
  // every block whose turn (k) has come by the current level is there
  function draw(){
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = COLOUR;
    const s = Math.ceil(CELL * ratio);
    for (const c of cells){
      if (!c.on || c.k > level) continue;
      ctx.fillRect(Math.round(c.x * ratio), Math.round(c.y * ratio), s, s);
    }
  }
  // runs the level from where it is to `to`: up brings blocks in from the
  // edges, down takes the innermost away first
  function sweep(to, ms){
    cancelAnimationFrame(raf);
    const from = level, start = performance.now();
    return new Promise(function(done){
      (function frame(now){
        const t = Math.min((now - start) / ms, 1);
        level = from + (to - from) * t;
        draw();
        if (t < 1) raf = requestAnimationFrame(frame); else done();
      })(start);
    });
  }

  function open(){
    stop();
    build();
    level = 0;
    if (still){ level = 1; draw(); return; }
    sweep(1, IN_MS).then(function(){
      // every 0.3s eight edge blocks change, each a real change (one going
      // or one coming), so the ragged edge keeps flickering; the rest stay put
      timer = setInterval(function(){
        for (let k = 0, tries = 0; k < FLIPS && edge.length && tries < FLIPS * 6; tries++){
          const c = edge[(Math.random() * edge.length) | 0];
          const on = roll(c);
          if (on !== c.on){ c.on = on; k++; }
        }
        draw();
      }, FLIP_MS);
    });
  }
  function stop(){ cancelAnimationFrame(raf); clearInterval(timer); raf = timer = 0; }

  // the first block there is along a ray from (x, y), in the panel's px (for "About face", whose
  // burst throws its pieces at the blocks): its corner, and its k, so when it'll go (at
  // (1 - k) of the way through the exit); null if the ray leaves the window first
  panel.pixelHit = function(x, y, dx, dy){
    const g = panel.pixelGrid, W = panel.clientWidth, H = panel.clientHeight;
    for (let d = 0; d < 3000; d += CELL / 3){
      const px = x + dx * d, py = y + dy * d;
      if (px < 0 || py < 0 || px > W || py > H) return null;
      const c = index.get(Math.floor((px - g.x0) / CELL) + ',' + Math.floor((py - g.y0) / CELL));
      if (c && c.on && c.k <= level) return { x:c.x, y:c.y, k:c.k, d:d };
    }
    return null;
  };
  // the pop-up code calls this to close ABOUT: the blocks fly back out first (over ms, if the
  // caller wants it quicker: "About face" does, to keep up with its burst)
  panel.exit = function(ms){
    clearInterval(timer);
    if (still || !cells.length) return Promise.resolve();
    return sweep(0, ms || OUT_MS);
  };

  new MutationObserver(function(){
    if (panel.classList.contains('is-open')) open();
    else stop();
  }).observe(panel, { attributes:true, attributeFilter:['class'] });
  window.addEventListener('resize', function(){
    if (!panel.classList.contains('is-open')) return;
    stop(); build(); level = 1; draw();
  });
})();

/* Embedded contact (contact.html?embed, inside home's CONTACT pop-up): a click
   on the empty space round the boxes, Esc, or the home page asking
   ('pop-exit') plays the exit: the boxes drop off the bottom of the window,
   one after another from the left, and the progress ticks go the other way, up
   off the top; then it tells the home
   page to close the pop-up ('pop-close'), which fades the blur out. Clicking a
   box still does that box's own thing. While the boxes' intro is still
   running, clicks do nothing at all; Esc still closes, straight away. */
(function(){
  if (!document.documentElement.classList.contains('embed') || window.parent === window) return;
  const scroller = document.querySelector('.contact-boxes');
  let leaving = false;
  function close(){ window.parent.postMessage('pop-close', window.location.origin); }
  function intro(){ return scroller && scroller.classList.contains('is-intro'); }

  function exit(){
    if (leaving) return;
    leaving = true;
    if (!scroller || intro()){ close(); return; }   // nothing settled to animate yet
    const boxes = Array.prototype.slice.call(scroller.querySelectorAll('.contact-box'));
    const H = window.innerHeight, W = window.innerWidth;
    // the rail scrolls sideways, so it clips up and down too, and the boxes would be cut
    // off just under the row: its clip is stretched down to the window's bottom edge
    // first, as much height as bottom padding (border-box), so the boxes stay put
    const rail = scroller.getBoundingClientRect(), more = Math.max(0, H - rail.bottom);
    const pad = parseFloat(getComputedStyle(scroller).paddingBottom) || 0;
    scroller.style.transition = 'none';
    scroller.style.height = (rail.height + more) + 'px';
    scroller.style.paddingBottom = (pad + more) + 'px';
    scroller.style.marginBottom = -more + 'px';
    const at = boxes.map(b => b.getBoundingClientRect());
    // the boxes in view leave left to right, each a step behind the last; the ones
    // scrolled out of view are hidden by the rail anyway, so they just go. `translate`
    // rather than transform, so whatever transform a box already has stays put
    const seen = at.map((r, i) => i).filter(i => at[i].right > 0 && at[i].left < W)
      .sort((a, b) => at[a].left - at[b].left);
    const DUR = 720, STEP = 60, EASE = 'cubic-bezier(0.7, 0, 0.3, 1)';
    const runs = boxes.map(function(b, i){
      const k = seen.indexOf(i);
      return b.animate([{ translate:'0 0' }, { translate:'0 ' + Math.ceil(H - at[i].top + 40) + 'px' }], {
        duration:k < 0 ? 0 : DUR, delay:k < 0 ? 0 : k * STEP, easing:EASE, fill:'forwards'
      }).finished;
    });
    // and the ticks rise out by the top as the first box starts down (the bar's own
    // translateY(-50%) centring is a transform, which `translate` adds to)
    const bar = document.getElementById('contactProgress');
    if (bar){
      const top = bar.getBoundingClientRect().bottom + 40;
      runs.push(bar.animate([{ translate:'0 0' }, { translate:'0 ' + -Math.ceil(top) + 'px' }], {
        duration:DUR, easing:EASE, fill:'forwards'
      }).finished);
    }
    Promise.all(runs).then(close, close);
  }

  // capture, so this runs before the site's own link handling
  document.addEventListener('click', function(e){
    if (intro() || leaving){ e.preventDefault(); e.stopPropagation(); return; }
    if (e.target.closest && e.target.closest('.close-btn')){ e.preventDefault(); exit(); return; }
    if (e.target.closest && e.target.closest('.contact-box, a, button')) return;
    exit();
  }, true);
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape') exit(); });
  window.addEventListener('message', function(e){
    if (e.origin === window.location.origin && e.data === 'pop-exit') exit();
  });
})();

/* Contact boxes still waiting for their address (href="#"): a click does
   nothing, rather than opening a copy of this page in a new tab. Fill in the
   href and the box works. */
(function(){
  document.addEventListener('click', function(e){
    const box = e.target.closest && e.target.closest('a.contact-box[href="#"]');
    if (box) e.preventDefault();
  });
})();

/* Pixel field (journey.html): a grid of large square pixels behind the page,
   after thibaud.film. Dark colours only. A few soft clouds of colour drift
   across it, each in its own direction and turning as it goes, and the grid
   quantises them into hard cells; on top of that, single cells flicker, a row
   now and then slips sideways, and a block of cells flashes another dark
   colour for a moment. It steps at about 12 frames a second rather than
   gliding, which is what makes it read as glitching pixels. One canvas pixel
   per cell, scaled up unsmoothed by CSS (.pixel-bg). Reduced motion gets a
   single still frame.

   And the way in (home): JOURNEY builds the field's own first frame up over the window, as
   ABOUT's blocks build, each cell simply appearing in its own place and colour, from every
   side and corner inward, outer ones first with a little randomness, till the window is
   all field; then journey.html opens on that very frame (the same seed, handed over in
   sessionStorage; its head script hides the page till it's drawn, html.journey-in) and
   starts moving from there, so nothing jumps or changes on the way. And the way out, the
   other way about: [CLOSE] stops the field on the frame it's at and home opens under that
   very frame (handed over in sessionStorage, cell by cell; home's head script hides it till
   it's drawn, html.journey-out), which leaves it cell by cell, the innermost first, back out
   to the edges. Reduced motion: the links are just links. */
(function(){
  const canvas = document.querySelector('.pixel-bg');
  const link = document.querySelector('a.home-nav[href="journey.html"]');
  const html = document.documentElement;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let back = null;
  if (html.classList.contains('journey-out')){
    try {
      back = JSON.parse(sessionStorage.getItem('journeyOut'));
      sessionStorage.removeItem('journeyOut');
    } catch(e){}
    if (calm || !back) html.classList.remove('journey-out');
  }
  if (!canvas && (!link || calm)) return;

  const CELL = 45;                 // css px per pixel, as on thibaud.film
  const STEP = 1000 / 12;          // ms per frame: stepped, not smooth
  const IN_MS = 900, OUT_MS = 900, JITTER = 0.3;   // the way in from home, and back out
  const BASE = [18, 19, 22];       // the page's own near-black
  // the clouds' colours: greys, oxblood, brown, olive, navy, all kept dark
  const TINTS = [
    [62, 64, 70], [80, 82, 88], [40, 41, 46], [68, 26, 30],
    [66, 48, 32], [52, 53, 36], [34, 43, 64], [8, 8, 10]
  ];
  // the field's start is drawn from a seed, so home and journey.html make the same one;
  // everything after that is left to chance
  function seeded(seed){
    return function(){
      seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  let random = Math.random;
  const rand = (a, b) => a + random() * (b - a);
  const pick = arr => arr[Math.floor(random() * arr.length)];

  let cols = 0, rows = 0;
  let blobs = [], noise = null, glitches = [];

  function size(){
    cols = Math.ceil(window.innerWidth / CELL);
    rows = Math.ceil(window.innerHeight / CELL);
    noise = new Float32Array(cols * rows).map(() => rand(-1, 1));
    if (!blobs.length) blobs = TINTS.map(function(c){
      return {
        c: c,
        x: rand(0, cols), y: rand(0, rows),
        r: rand(3, 7),                       // radius in cells
        a: rand(0, Math.PI * 2),             // heading
        v: rand(0.06, 0.2),                  // cells per frame
        turn: rand(-0.06, 0.06),             // how it bends its path
        k: rand(0.7, 1)                      // how strongly it colours
      };
    });
  }
  // one canvas pixel a cell, shown a cell's size
  function fit(el){
    el.width = cols; el.height = rows;
    el.style.width = cols * CELL + 'px';
    el.style.height = rows * CELL + 'px';
  }

  function move(){
    blobs.forEach(function(b){
      b.turn += rand(-0.02, 0.02);
      b.turn = Math.max(-0.08, Math.min(0.08, b.turn));
      b.a += b.turn;
      b.x += Math.cos(b.a) * b.v;
      b.y += Math.sin(b.a) * b.v;
      const m = b.r;                         // wrap round, just out of sight
      if (b.x < -m) b.x = cols + m; else if (b.x > cols + m) b.x = -m;
      if (b.y < -m) b.y = rows + m; else if (b.y > rows + m) b.y = -m;
    });
    // a few cells re-roll their flicker each frame
    for (let n = Math.ceil(cols * rows * 0.06); n--; ) noise[Math.floor(Math.random() * noise.length)] = rand(-1, 1);
    // start a glitch now and then: a row slipping sideways, or a block flashing
    if (Math.random() < 0.12){
      if (Math.random() < 0.5){
        const y = Math.floor(rand(0, rows));
        glitches.push({ kind:'shift', y0:y, y1:Math.min(rows, y + 1 + Math.floor(rand(0, 3))), dx:(Math.random() < 0.5 ? -1 : 1) * Math.ceil(rand(0, 4)), life:Math.ceil(rand(2, 6)) });
      } else {
        const w = Math.ceil(rand(1, 6)), h = Math.ceil(rand(1, 4));
        glitches.push({ kind:'block', x0:Math.floor(rand(0, cols)), y0:Math.floor(rand(0, rows)), w:w, h:h, c:pick(TINTS), life:Math.ceil(rand(2, 8)) });
      }
    }
    glitches.forEach(g => g.life--);
    glitches = glitches.filter(g => g.life > 0);
  }

  function colourAt(x, y){
    let r = BASE[0], g = BASE[1], bl = BASE[2];
    for (let i = 0; i < blobs.length; i++){
      const b = blobs[i], dx = x + 0.5 - b.x, dy = y + 0.5 - b.y;
      const w = Math.exp(-(dx * dx + dy * dy) / (b.r * b.r)) * b.k;
      if (w < 0.01) continue;
      r += (b.c[0] - r) * w; g += (b.c[1] - g) * w; bl += (b.c[2] - bl) * w;
    }
    const f = noise[y * cols + ((x % cols) + cols) % cols] * 9;   // flicker, a few levels either way
    return [r + f, g + f, bl + f];
  }

  // the field as it stands, cell by cell, into `img`; `only`, if given, says which cells to
  // fill (the way in), the rest left clear
  function paint(img, only){
    const d = img.data;
    for (let y = 0; y < rows; y++){
      let shift = 0;
      for (let i = 0; i < glitches.length; i++){
        const gl = glitches[i];
        if (gl.kind === 'shift' && y >= gl.y0 && y < gl.y1) shift = gl.dx;
      }
      for (let x = 0; x < cols; x++){
        const o = (y * cols + x) * 4;
        if (only && !only(x, y)){ d[o + 3] = 0; continue; }
        let c = colourAt(x - shift, y);
        for (let i = 0; i < glitches.length; i++){
          const gl = glitches[i];
          if (gl.kind === 'block' && x >= gl.x0 && x < gl.x0 + gl.w && y >= gl.y0 && y < gl.y0 + gl.h) c = gl.c;
        }
        // stepped to 6 levels a channel: no smooth gradients inside the grid
        d[o]     = Math.round(c[0] / 6) * 6;
        d[o + 1] = Math.round(c[1] / 6) * 6;
        d[o + 2] = Math.round(c[2] / 6) * 6;
        d[o + 3] = 255;
      }
    }
  }

  // each cell's turn: 0 at the window's edge, 1 at its middle, loosened a little so the
  // front is ragged
  function turns(){
    const W = window.innerWidth, H = window.innerHeight;
    const turn = new Float32Array(cols * rows);
    for (let y = 0; y < rows; y++){
      for (let x = 0; x < cols; x++){
        const mx = Math.min((x + 0.5) * CELL, W), my = Math.min((y + 0.5) * CELL, H);
        const inward = Math.min(mx, W - mx, my, H - my) / (Math.min(W, H) / 2);
        turn[y * cols + x] = Math.min(inward, 1) * (1 - JITTER) + Math.random() * JITTER;
      }
    }
    return turn;
  }

  // home, back from journey.html by its [CLOSE]: under the frame it stopped on, which leaves
  // from the middle out
  if (!canvas && back){
    cols = back.cols; rows = back.rows;
    const cover = document.createElement('canvas');
    cover.className = 'journey-blocks';
    cover.setAttribute('aria-hidden', 'true');
    fit(cover);
    document.body.appendChild(cover);
    const cctx = cover.getContext('2d'), img = cctx.createImageData(cols, rows), d = img.data;
    const cells = atob(back.cells), turn = turns();
    function show(level){
      for (let i = 0; i < cols * rows; i++){
        d[i * 4] = cells.charCodeAt(i * 3);
        d[i * 4 + 1] = cells.charCodeAt(i * 3 + 1);
        d[i * 4 + 2] = cells.charCodeAt(i * 3 + 2);
        d[i * 4 + 3] = turn[i] <= level ? 255 : 0;
      }
      cctx.putImageData(img, 0, 0);
    }
    show(1);
    html.classList.remove('journey-out');
    const begin = performance.now();
    (function frame(now){
      const t = Math.min((now - begin) / OUT_MS, 1);
      show(1 - t);
      if (t < 1) requestAnimationFrame(frame); else cover.remove();
    })(begin);
  }

  // home: JOURNEY builds the field's first frame up over the window, then goes
  if (!canvas){
    let going = null;
    link.addEventListener('click', function(e){
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (going) return;
      const seed = 1 + Math.floor(Math.random() * 2147483646);
      random = seeded(seed);
      blobs = [];
      size();
      random = Math.random;
      going = document.createElement('canvas');
      going.className = 'journey-blocks';
      going.setAttribute('aria-hidden', 'true');
      fit(going);
      document.body.appendChild(going);
      const ctx = going.getContext('2d'), img = ctx.createImageData(cols, rows);
      const turn = turns();
      const start = performance.now();
      (function frame(now){
        const level = Math.min((now - start) / IN_MS, 1);
        paint(img, (x, y) => turn[y * cols + x] <= level);
        ctx.putImageData(img, 0, 0);
        if (level < 1){ requestAnimationFrame(frame); return; }
        try {
          sessionStorage.setItem('journeyIn', String(seed));
          sessionStorage.setItem('pageTransition', '1');
        } catch(err){}
        window.location.href = link.href;
      })(start);
    });
    // back again from the browser's memory of home, cells and all
    window.addEventListener('pageshow', function(e){
      if (!e.persisted || !going) return;
      going.remove();
      going = null;
    });
    return;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  let img = null;
  function start(){
    size();
    fit(canvas);
    img = ctx.createImageData(cols, rows);
  }
  function draw(){
    paint(img);
    ctx.putImageData(img, 0, 0);
  }

  // arrived by home's JOURNEY: the same seed, so the same first frame home ended on
  const seed = +html.getAttribute('data-journey-seed');
  if (seed) random = seeded(seed);
  start();
  random = Math.random;
  draw();
  html.classList.remove('journey-in');
  window.addEventListener('resize', function(){ start(); draw(); });
  if (calm) return;

  let last = performance.now(), leaving = false;
  (function tick(now){
    if (leaving) return;
    if (now - last >= STEP){ last = now; move(); draw(); }
    requestAnimationFrame(tick);
  })(last);

  // [CLOSE]: the field stops where it is, and that frame goes to home, three bytes a cell
  const closer = document.querySelector('.close-btn');
  if (closer) closer.addEventListener('click', function(e){
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    leaving = true;
    let cells = '';
    for (let i = 0; i < cols * rows; i++){
      cells += String.fromCharCode(img.data[i * 4], img.data[i * 4 + 1], img.data[i * 4 + 2]);
    }
    try {
      sessionStorage.setItem('journeyOut', JSON.stringify({ cols:cols, rows:rows, cells:btoa(cells) }));
      sessionStorage.setItem('pageTransition', '1');
    } catch(err){}
    window.location.href = closer.href;
  });
  // back again from the browser's memory of this page: moving again
  window.addEventListener('pageshow', function(e){
    if (!e.persisted || !leaving) return;
    leaving = false;
    last = performance.now();
    requestAnimationFrame(function tick(now){
      if (leaving) return;
      if (now - last >= STEP){ last = now; move(); draw(); }
      requestAnimationFrame(tick);
    });
  });
})();

/* Decrypting text ([data-decrypt], journey.html's COMING SOON): the line
   decodes itself on a loop. Each letter churns through random glyphs and
   locks in, roughly left to right; the line holds with the odd letter
   glitching for a frame or two; then it scrambles back to noise and decodes
   again. A letter the pointer passes over churns for a moment on its own and
   locks back in, whatever the rest is doing. The real text stays in a screen-reader-only copy,
   and the churning copy is hidden from them. Reduced motion leaves the text as
   it is. */
(function(){
  const els = document.querySelectorAll('[data-decrypt]');
  if (!els.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const GLYPHS = '01<>[]{}/\\|=+*-#%&$@?!ABCDEFGHKMNXZ';
  const TICK = 50;                          // ms between glyph changes
  const glyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

  els.forEach(function(el){
    const text = el.textContent.trim();
    const chars = Array.from(text);
    el.textContent = '';
    const real = document.createElement('span');
    real.className = 'sr-only';
    real.textContent = text;
    const shown = document.createElement('span');
    shown.setAttribute('aria-hidden', 'true');
    // a span a letter, so each can be hovered on its own
    const cells = chars.map(function(c){
      const cell = document.createElement('span');
      cell.textContent = c;
      shown.appendChild(cell);
      return cell;
    });
    el.append(real, shown);
    const HOT_MS = 400;                     // how long a hovered letter churns
    const hot = chars.map(() => 0);         // till when each one does

    let t = 0, phase = 'decode', lock = [], glitch = new Map();
    function plan(){
      // when each letter locks: left to right with some scatter
      lock = chars.map((c, i) => i * 70 + Math.random() * 450);
    }
    plan();

    function render(){
      const now = performance.now();
      chars.forEach(function(c, i){
        let show = c;
        // a hovered letter's glyphs now and then come up red or blue; nothing else's
        const r = hot[i] > now && c !== ' ' ? Math.random() : 1;
        cells[i].classList.toggle('glitch-red', r < 0.11);
        cells[i].classList.toggle('glitch-blue', r >= 0.11 && r < 0.22);
        if (c === ' ') show = ' ';
        else if (hot[i] > now) show = glyph();
        else if (phase === 'decode') show = t >= lock[i] ? c : glyph();
        else if (phase === 'hold') show = glitch.has(i) ? glitch.get(i) : c;
        else show = t >= lock[i] ? glyph() : c;    // 'encode': letters fall back to noise
        if (cells[i].textContent !== show) cells[i].textContent = show;
      });
    }

    // a letter hovered churns for a moment, then locks back in
    cells.forEach(function(cell, i){
      if (chars[i] === ' ') return;
      cell.addEventListener('mouseenter', function(){
        hot[i] = performance.now() + HOT_MS;
        render();
      });
    });

    setInterval(function(){
      t += TICK;
      const end = Math.max.apply(null, lock);
      if (phase === 'decode' && t > end){ phase = 'hold'; t = 0; }
      else if (phase === 'hold'){
        glitch.forEach((g, i) => { if (Math.random() < 0.5) glitch.delete(i); });
        if (Math.random() < 0.12){
          const i = Math.floor(Math.random() * chars.length);
          if (chars[i] !== ' ') glitch.set(i, glyph());
        }
        if (t > 3200){ glitch.clear(); phase = 'encode'; t = 0; lock = chars.map(() => Math.random() * 500); }
      }
      else if (phase === 'encode' && t > Math.max.apply(null, lock) + 250){ phase = 'decode'; t = 0; plan(); }
      render();
    }, TICK);
    render();
  });
})();

/* Home scroll (home): the page is still at the top. Scrolling down, the header's letters go
   up out of their masks with the first of the scroll, item by item from the left, and the
   walkers' glass zooms out, drawn wider and wider across the whole window, so there's never an
   edge, the walkers shrinking towards the middle, till, short of the bottom, their shadows have faded
   to nothing and it's pure white; scrolling a little further, the quote comes up in the
   middle, line by line through masks. All of it runs on one smoothed scroll, so it's always in
   step, either way, at any speed: scrolling back up, the glass zooms in and the header comes
   down with the last of it. With reduced motion it
   follows the scroll exactly. A reload starts at the top.
   Anywhere down the page, a little scroll back up brings the header back down (the owner asked:
   no going all the way to the top for it), through its masks as ever, and scrolling on down
   sends it up again. */
(function(){
  const stage = document.querySelector('.home-stage');
  const steps = document.querySelector('.home-steps');
  const header = document.querySelector('header');
  const quote = document.querySelector('.home-quote');
  if (!stage || !steps || !header) return;
  const html = document.documentElement;
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // each step at the same distance down the page as ever, now that the page (.home-stage, 270vh)
  // runs on past the quote: these are of the way down it
  const HEAD = 0.089;                  // of the way down, the header's gone by
  const SMALLEST = 0.12;               // how big the glass shows, all the way down
  const FADE_FROM = 0.225, FADE_TO = 0.45; // of the way down, the shadows fade out between
  const QUOTE_FROM = 0.51, QUOTE_TO = 0.675; // and, a little further on, the quote comes up between,
                                            // to stay for the rest of the way
  const FOLLOW = 0.22;                 // seconds to cover ~63% of the way to the scroll, at any frame rate
  const ease = t => -(Math.cos(Math.PI * t) - 1) / 2;
  const clamp01 = t => Math.min(1, Math.max(0, t));
  Array.prototype.forEach.call(header.children, function(item, i){ item.style.setProperty('--i', i); });
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
  // the header called back down: 0 not, 1 all the way. Asked for by a scroll up of PEEK_UP px
  // or more, put away by one down of PEEK_DOWN; it follows its target over PEEK_GLIDE
  const PEEK_UP = 20, PEEK_DOWN = 12, PEEK_GLIDE = 0.18;
  let peek = 0, peekTo = 0, was = scrollY, upBy = 0, downBy = 0;
  function steer(){
    const d = scrollY - was;
    was = scrollY;
    if (d < 0){ upBy -= d; downBy = 0; if (upBy >= PEEK_UP) peekTo = 1; }
    else if (d > 0){ downBy += d; upBy = 0; if (downBy >= PEEK_DOWN) peekTo = 0; }
    if (scrollY <= 0) peekTo = 0;      // at the top it's down anyway
  }
  let shown = -1, raf = 0, last = 0;
  function aim(){
    const room = html.scrollHeight - innerHeight;
    return room > 0 ? clamp01(scrollY / room) : 0;
  }
  function apply(){
    const up = ease(clamp01(shown / HEAD)) * (1 - ease(peek));
    html.classList.toggle('home-scrolled', shown > 0);
    // called back down far enough to use: clickable, and the walkers' tint reads for it again
    html.classList.toggle('home-peek', shown > 0 && up < 0.5);
    header.style.setProperty('--up', up.toFixed(4));
    if (quote) quote.style.setProperty('--q', ease(clamp01((shown - QUOTE_FROM) / (QUOTE_TO - QUOTE_FROM))).toFixed(4));
    if (!steps.view) return;
    // zooming out evenly to the eye: the size falls away geometrically
    steps.view.zoom = Math.pow(SMALLEST, ease(clamp01(shown / FADE_TO)));
    steps.view.ink = 1 - ease(clamp01((shown - FADE_FROM) / (FADE_TO - FADE_FROM)));
  }
  function tick(now){
    raf = 0;
    const to = aim();
    const dt = last && now ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
    last = now || 0;
    if (calm || shown < 0) shown = to;
    else {
      shown += (to - shown) * (1 - Math.exp(-dt / FOLLOW));
      if (Math.abs(to - shown) < 0.0002) shown = to;
    }
    if (calm) peek = peekTo;
    else {
      peek += (peekTo - peek) * (1 - Math.exp(-dt / PEEK_GLIDE));
      if (Math.abs(peekTo - peek) < 0.002) peek = peekTo;
    }
    apply();
    if (shown !== to || peek !== peekTo) raf = requestAnimationFrame(tick);
    else last = 0;
  }
  window.addEventListener('scroll', function(){ steer(); if (!raf) raf = requestAnimationFrame(tick); }, { passive:true });
  tick();
})();

/* Space (home): the whole site as one plane, after the owner's map, all of it in home: journey
   above home, work (lab.html) to its left, playground to its right, about below it, contact
   below playground (about's right). Each page is a room the size of the window, beside home,
   the page itself in a frame (page.html?room, loaded when first wanted), so nothing loads
   when moving between them. Home's JOURNEY link and the pop-ups' links to the rooms go there,
   and a room's [CLOSE] goes home: an instant cut (2026-12-20, the owner removed the slide, and
   the sides of the window that led to the rooms). The address keeps the room (#journey). The
   walkers wait while home's away. */
(function(){
  const html = document.documentElement;
  if (!document.body || !document.body.classList.contains('home') || window.top !== window) return;
  const ROOMS = {
    index:[1, 1, 'HOME', ''], journey:[1, 0, 'JOURNEY', 'journey.html'], lab:[0, 1, 'WORK', 'lab.html'],
    playground:[2, 1, 'PLAYGROUND', 'playground.html'], about:[1, 2, 'ABOUT', 'about.html'], contact:[2, 2, 'CONTACT', 'contact.html']
  };
  const PAGES = {};
  Object.keys(ROOMS).forEach(n => { if (ROOMS[n][3]) PAGES[ROOMS[n][3]] = n; });
  html.classList.add('space');

  // the rooms, each a frame the size of the window, laid out round home
  const panels = {};
  Object.keys(ROOMS).forEach(function(name){
    if (name === 'index') return;
    const panel = document.createElement('div');
    panel.className = 'room-panel';
    panel.setAttribute('data-room', name);
    document.body.appendChild(panel);
    panels[name] = { el:panel, frame:null, hash:'' };
  });
  function load(name, hash){
    const p = panels[name]; if (!p) return;
    hash = hash || '';
    if (p.frame && p.hash === hash) return;
    if (!p.frame){
      p.frame = document.createElement('iframe');
      p.frame.title = ROOMS[name][2].toLowerCase();
      p.el.appendChild(p.frame);
    }
    p.hash = hash;
    p.frame.src = ROOMS[name][3] + '?room' + hash;
  }

  // the plane put on a room at once: home's own layers (every child of body but the rooms) and
  // the rooms, all moved by their translate
  function pan(name){
    if (!ROOMS[name]) return;
    const c = ROOMS[name];
    if (name !== 'index') load(name, panels[name].hash);
    Array.prototype.forEach.call(document.body.children, function(el){
      if (el.tagName === 'SCRIPT' || el.classList.contains('room-panel')) return;
      el.style.translate = (1 - c[0]) * 100 + 'vw ' + (1 - c[1]) * 100 + 'vh';
    });
    Object.keys(panels).forEach(function(n){
      const r = ROOMS[n];
      panels[n].el.style.translate = (r[0] - c[0]) * 100 + 'vw ' + (r[1] - c[1]) * 100 + 'vh';
      panels[n].el.classList.toggle('is-here', n === name);
    });
    html.classList.toggle('away', name !== 'index');
    try { history.replaceState(null, '', name === 'index' ? location.pathname + location.search : '#' + name); } catch(e){}
  }

  // where it opens: the room in the address
  pan(ROOMS[location.hash.slice(1)] ? location.hash.slice(1) : 'index');

  // links to the rooms (JOURNEY, the pop-ups' VIEW ALL and projects) go there in place
  document.addEventListener('click', function(e){
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.hasAttribute('data-pop')) return;
    const url = new URL(a.getAttribute('href'), location.href);
    if (url.origin !== location.origin) return;
    const room = PAGES[url.pathname.split('/').pop()];
    if (!room) return;
    e.preventDefault(); e.stopImmediatePropagation();
    // a pop-up open: shut it as Esc would
    const open = html.classList.contains('whois-open');
    if (open) document.dispatchEvent(new KeyboardEvent('keydown', { key:'Escape', bubbles:true }));
    load(room, url.hash);
    setTimeout(function(){ pan(room); }, open ? 450 : 0);
  }, true);

  // from the rooms: [CLOSE], go home
  window.addEventListener('message', function(e){
    if (e.origin !== location.origin || !e.data || typeof e.data !== 'object') return;
    if (e.data.room === 'go' && ROOMS[e.data.to]) pan(e.data.to);
  });
})();

/* A room of the plane (an inner page in home's frame, page.html?room; "Space"): its [CLOSE]
   goes home in place rather than leaving. */
(function(){
  const html = document.documentElement;
  if (window.parent === window || !/[?&]room\b/.test(location.search)) return;
  html.classList.add('room-embed');
  document.addEventListener('click', function(e){
    const close = e.target.closest && e.target.closest('.close-btn');
    if (!close) return;
    e.preventDefault(); e.stopImmediatePropagation();
    window.parent.postMessage({ room:'go', to:'index' }, location.origin);
  }, true);
})();


/* Preloader (home): after yannickgregoire.nl's opening, without its ASCII portrait and in this
   site's own fonts. The window opens black (html.preload, from the head); once the fonts are in,
   every letter of the header (the logo's V and C, the words, the time), at about text size, slides
   up into the window's foot from below it, left to right, as one even row across the window, in
   white. Then the black slides up off the window, showing the walkers already on their way, the
   row turning to ink as the black's edge passes it. Then, over the page, each letter grows up from
   the foot, left to right, to the window's full height, every letter the same width and the same
   full height, a gap between the words, so each word reads; then each squashes back into its own
   place and size in the header, and the real header takes over. It's all drawn on one canvas,
   every frame, so the letters stay sharp at any size and nothing has to be rasterised big at the
   start (copies scaled by CSS stuttered): white where the black still is, ink where the page
   shows. The walkers wait under the black. Only on a fresh visit: the head script leaves html.preload off on the way back from another
   page, straight into a room, and with reduced motion. Input waits till it's over. */
(function(){
  const html = document.documentElement;
  const header = document.querySelector('body.home header');
  if (!header || !html.classList.contains('preload')) return;
  const HOLD_MS = 210;                          // bare black, before the first letter comes in
  const SLIDE_MS = 600, SLIDE_SPREAD_MS = 305;  // each letter's slide up into view, easing in and out; first to last
  const START_H = 2.1;                          // its height as it slides in, in slot widths
  // each step starts before the last one has settled, so it reads as one motion, not pieces
  // (the owner's ask): the black lifts as the row's last letters land, the letters grow as the
  // black clears the top, and they squash down as the last of them reaches full height
  const LIFT_AT = 0.75, LIFT_MS = 610;          // the black slides up off the window, from 3/4 into the last letter's slide
  const GROW_AT = 0.55;                         // the letters grow from this far into the lift
  const GROW_MS = 425, GROW_SPREAD_MS = 240;    // each letter's rise (unhurried, the owner's ask); first to last letter
  const SQUASH_AT = 0.85;                       // they squash from this far into the last letter's rise
  const SQUASH_MS = 570, SQUASH_SPREAD_MS = 220;  // all ~15% shorter than before (the owner asked for slightly faster): ~2.7s
  const PAD = 16;                               // the row's margin, the header's own 1rem
  const FILL = 0.84;                            // of its slot a letter fills, the rest is spacing
  const FONT_WAIT_MS = 2500;
  const INK = getComputedStyle(html).getPropertyValue('--ink').trim() || '#17181C';
  const V = new Path2D('M0 0H50V100Z');
  const C = new Path2D('M50 0A50 50 0 0 0 50 100V69A19 19 0 0 1 50 31Z');
  const t0 = performance.now();

  const canvas = document.createElement('canvas');
  canvas.className = 'preload-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  let W = innerWidth, H = innerHeight;
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  html.classList.add('preloading');
  html.classList.remove('preload');

  // nothing scrolls or clicks through while it plays
  function hold(e){ e.preventDefault(); }
  const KEYS = [' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End'];
  function holdKeys(e){ if (KEYS.indexOf(e.key) >= 0) e.preventDefault(); }
  addEventListener('wheel', hold, { passive:false });
  addEventListener('touchmove', hold, { passive:false });
  addEventListener('keydown', holdKeys);
  function finish(){
    html.classList.remove('preloading', 'preload-hold');
    canvas.remove();
    removeEventListener('wheel', hold);
    removeEventListener('touchmove', hold);
    removeEventListener('keydown', holdKeys);
  }

  const wait = ms => new Promise(done => setTimeout(done, ms));
  const frame = () => new Promise(done => requestAnimationFrame(() => done()));
  const fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fonts, wait(FONT_WAIT_MS)])
    .then(function(){
      // a reload keeps the scroll, but the header is only whole at the top
      if (scrollY) scrollTo(0, 0);
      return frame().then(frame);
    })
    .then(function(){ return wait(Math.max(0, HOLD_MS - (performance.now() - t0))); })
    .then(play)
    .catch(finish);

  // the header as letters, in order, each with where and how it sits there (pen at x, baseline y;
  // its ink from left/up to right/down of the pen) and how to draw it; null marks a gap between words
  function letters(){
    const out = [];
    const range = document.createRange();
    let item = null;
    function gap(){ if (out.length && out[out.length - 1] !== null) out.push(null); }
    header.querySelectorAll('.home-logo .home-ch').forEach(function(piece){
      const r = piece.getBoundingClientRect();
      const shape = piece.classList.contains('logo-v') ? V : C;
      out.push({ x:r.left, y:r.bottom, left:0, right:r.width, up:r.height, down:0,
        draw:function(){ ctx.save(); ctx.translate(0, -r.height); ctx.scale(r.width / 50, r.height / 100); ctx.fill(shape); ctx.restore(); } });
    });
    const walker = document.createTreeWalker(header, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()){
      const el = node.parentElement;
      if (el.closest('.sr-only, .home-logo')) continue;
      const own = el.closest('header > *');
      if (own !== item){ gap(); item = own; }
      const cs = getComputedStyle(el);
      const font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      const upper = cs.textTransform === 'uppercase';
      const clock = !!el.closest('#bkk-time');
      for (let i = 0; i < node.data.length; i++){
        const ch = upper ? node.data[i].toUpperCase() : node.data[i];
        if (!ch.trim()){ gap(); continue; }
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const r = range.getClientRects()[0];
        if (!r || !r.width) continue;
        ctx.font = font;
        const m = ctx.measureText(ch);
        const H_ = ctx.measureText('H');
        const letter = {
          // punctuation keeps its own shape, sized and set on the line as a capital would be, so a
          // comma stays a comma and a colon a colon; letters and digits all fill the same box
          punct:!/[A-Za-z0-9]/.test(ch),
          capUp:H_.actualBoundingBoxAscent, capW:H_.actualBoundingBoxLeft + H_.actualBoundingBoxRight,
          x:r.left, y:r.top + m.fontBoundingBoxAscent,
          left:m.actualBoundingBoxLeft, right:m.actualBoundingBoxRight,
          up:m.actualBoundingBoxAscent, down:m.actualBoundingBoxDescent,
          // the time's letters are read as they're drawn, so it never falls behind the clock
          draw:function(){ ctx.font = font; ctx.fillText(clock ? (upper ? el.textContent.toUpperCase() : el.textContent) : ch, 0, 0); }
        };
        if (letter.left + letter.right < 0.5) letter.right = letter.left + 0.5;
        if (letter.up + letter.down < 0.5) letter.up = 0.5;
        out.push(letter);
      }
    }
    if (out[out.length - 1] === null) out.pop();
    return out;
  }

  const easeInOutSine = t => (1 - Math.cos(Math.PI * t)) / 2;  // the gentlest in-out: the grow
  const easeInOut3 = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const clamp = t => t < 0 ? 0 : t > 1 ? 1 : t;
  const mix = (a, b, t) => a + (b - a) * t;

  function play(){
    const row = letters();
    const all = row.filter(Boolean);
    if (!all.length){ finish(); return; }
    // the row: every letter in a slot of the same width, its ink filling the slot's middle and
    // the window's height bar the margin; the gaps between words are slots too
    const slot = (W - 2 * PAD) / row.length;
    row.forEach(function(l, i){
      if (!l) return;
      l.k = i / (row.length - 1 || 1);
      if (l.punct){
        // a capital's width and height, its ink in the slot's middle, on the row's line
        l.sx = slot * FILL / l.capW;
        l.ref = l.capUp;
        l.foot = 0;
        l.tx = PAD + (i + 0.5) * slot - (l.right - l.left) / 2 * l.sx;
      } else {
        // its ink filling the slot's middle and the row's height
        l.sx = slot * FILL / (l.left + l.right);
        l.ref = l.up + l.down;
        l.foot = l.down;
        l.tx = PAD + i * slot + slot * (1 - FILL) / 2 + l.left * l.sx;
      }
    });
    const liftFrom = SLIDE_SPREAD_MS + SLIDE_MS * LIFT_AT;
    const growFrom = liftFrom + LIFT_MS * GROW_AT;
    const squashFrom = growFrom + GROW_SPREAD_MS + GROW_MS * SQUASH_AT;
    const small = slot * START_H;           // a letter's ink height as it slides in
    const end = squashFrom + SQUASH_SPREAD_MS + SQUASH_MS;
    html.classList.add('preload-hold');
    let released = false;
    const start = performance.now();

    function place(l, t){
      // sliding up into the window's foot at about text size, growing from there to the window's
      // height, its foot standing still, then down into the header
      const slide = easeInOut3(clamp((t - l.k * SLIDE_SPREAD_MS) / SLIDE_MS));
      const grow = easeInOutSine(clamp((t - growFrom - l.k * GROW_SPREAD_MS) / GROW_MS));
      const down = easeInOut3(clamp((t - squashFrom - l.k * SQUASH_SPREAD_MS) / SQUASH_MS));
      let sx = l.sx, sy = mix(small, H - 2 * PAD, grow) / l.ref;
      let x = l.tx, y = H - PAD - l.foot * sy + (1 - slide) * (small + PAD + 8);
      x = mix(x, l.x, down); y = mix(y, l.y, down);
      sx = mix(sx, 1, down); sy = mix(sy, 1, down);
      return [x, y, sx, sy];
    }
    function paint(t, edge){
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#000';
      if (edge > 0) ctx.fillRect(0, 0, W, edge);
      const at = all.map(l => place(l, t));
      // white where the black is, ink below its edge, where the page shows
      [['#fff', 0, edge], [INK, edge, H]].forEach(function(pass){
        if (pass[2] - pass[1] <= 0) return;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, pass[1], W, pass[2] - pass[1]);
        ctx.clip();
        ctx.fillStyle = pass[0];
        all.forEach(function(l, i){
          const p = at[i];
          if (p[3] < 0.001) return;
          ctx.setTransform(dpr * p[2], 0, 0, dpr * p[3], dpr * p[0], dpr * p[1]);
          l.draw();
        });
        ctx.restore();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      });
    }
    (function tick(now){
      const t = now - start;
      // the walkers start again under the black just before it lifts, so they're on their way when shown
      if (!released && t >= liftFrom - 150){ released = true; html.classList.remove('preload-hold'); }
      // cubic, not quartic: the quartic's long still ends made each step stop before the next
      const lift = easeInOut3(clamp((t - liftFrom) / LIFT_MS));
      paint(t, H * (1 - lift));
      if (t < end) requestAnimationFrame(tick);
      else finish();
    })(start);
  }
})();

/* About face (home, #whois): an ink flame beside the words, our own character (the owner's
   reference was someone else's fireball logo). All of it burns the whole time ABOUT is open: the
   head's edge licked by flames running up it, and each tongue its own flame rooted in the head, shooting up and dropping back unevenly (noise, not a sine),
   swaying, with a ripple running up it from root to tip; now and then a little flame breaks off a
   tip, rises and burns out; and the whole of it bobs and rocks from its base. Leaving ABOUT, the
   words fade as it flares up, then it bursts into shards flung out at the black blocks, landing
   against them as pixels on their grid, and going with them as the blocks leave.
   It drifts a little toward the cursor on a soft spring, tilting into the move, and its tongues
   trail behind as it goes (they're pushed by its speed); its eyes look that way too. While the cursor moves, every STEP px of travel (at most every GAP_MS) gives it
   a new face, never the same one twice running; when the cursor stops, the face holds. Every face
   is the same few numbers (each eye an ellipse cut by a slanted top lid and a bottom lid that can
   bow up into a smile, the mouth a lens that can be a line, a smile, a frown or an O), each riding
   a spring, so one face flows into the next instead of swapping, and a change caught halfway turns
   from where it is. It opens fierce. Reduced motion: no flicker or bob, faces change at once. */
(function(){
  var EYE0 = { x:0, y:0, rx:10, ry:12, lin:-1.3, lout:-1.3, bot:1.3, smile:0 };
  var MOUTH0 = { w:0, y:0, top:0, bottom:0, a:0 };
  // smooth noise in -1..1: random-looking, but it glides (fire never repeats like a sine)
  function hash(n){ n = Math.sin(n * 127.1) * 43758.5453; return n - Math.floor(n); }
  function noise(x){ var i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (hash(i) * (1 - u) + hash(i + 1) * u) * 2 - 1; }
  // the head is a flame too: round below, rising to a point the tongues grow out of, its edge
  // licked by waves of flame that run up both sides from its base, calm at the bottom and
  // growing toward the top, where they run into the tongues
  function headPath(t, wild){
    var pts = [], N = 64;
    for (var i = 0; i < N; i++){
      var th = Math.PI / 2 + i / N * Math.PI * 2;                         // from the bottom, round by the left
      var c = Math.cos(th), sn = Math.sin(th);
      // a flame's body: round below, its sides rising and drawing in to a point above
      var x = 100 + 50 * c * (sn < 0 ? 1 + 0.3 * sn : 1), y = 132 + (sn < 0 ? 66 : 50) * sn;
      var a = i / N * Math.PI * 2, u = (a <= Math.PI ? a : Math.PI * 2 - a) / Math.PI;   // 0 at the base .. 1 at the top
      var side = a <= Math.PI ? 0 : 2.1;
      var lick = (0.4 + 2.2 * u) * (1 + 2.2 * (wild || 0)) * (0.65 * Math.sin(Math.PI * 2 * (2.6 * u - 1.5 * t) + side) + 0.35 * noise(u * 4 - t * 2.2 + side * 3));
      pts.push([x + c * lick, y + sn * lick]);
    }
    return smooth(pts);
  }
  // the tongues, each its own flame rooted in the head: root x, y; height; width at the root;
  // lean (how far its tip curls out, times its height); side: one of the two low on the sides
  var TONGUES = [
    { x:60,  y:142, h:48, w:18, lean:-0.55, side:true },
    { x:66,  y:110, h:44, w:22, lean:-0.75, side:true },
    { x:72,  y:100, h:60, w:30, lean:-0.32 },
    { x:102, y:92,  h:86, w:36, lean:0.08 },
    { x:130, y:98,  h:62, w:30, lean:0.36 },
    { x:136, y:108, h:42, w:20, lean:0.8, side:true },
    { x:140, y:140, h:46, w:17, lean:0.55, side:true }
  ];
  var tips = [];                       // where each tip is this frame (sparks leave from them)
  // t: time in seconds; dx, dy: how far the moving flame drags its tips back (the tallest the most)
  // grow: how much of their height the tongues have (they sink into the body as it burns out)
  function flamePath(t, dx, dy, grow, wild){
    var d = headPath(t, wild), S = 14;
    if (grow === undefined) grow = 1;
    tips = [];
    TONGUES.forEach(function(g, i){
      var seed = i * 17.3;
      // it shoots up and drops back, unevenly; sways slowly; and a ripple runs up it, root to tip
      var H = (g.h * (1 + 0.16 * noise(t * 2.4 + seed) + 0.05 * noise(t * 7 + seed)) - (dy || 0) * 0.4) * grow;
      var sway = 6 * noise(t * 1.1 + seed + 5) + (dx || 0);
      var left = [], right = [];
      var spine = function(s){ return [
        g.x + g.lean * g.h * Math.pow(s, 1.6) + sway * s * s + 4.5 * Math.pow(s, 1.3) * Math.sin(Math.PI * 2 * (1.7 * t - 1.1 * s) + seed),
        g.y - H * s ]; };
      for (var j = 0; j <= S; j++){
        var s = j / S, p = spine(s), q = spine(Math.min(1, s + 0.02)), r = spine(Math.max(0, s - 0.02));
        var tx = q[0] - r[0], ty = q[1] - r[1], l = Math.hypot(tx, ty) || 1;
        // a teardrop: fullest a little above the root, narrowing to the tip, breathing a little
        // (the side ones narrower again right at the root, so they don't poke out of the head's sides)
        var hw = g.w / 2 * Math.pow(1 - s, 0.85) * (1 + 0.5 * s * (1 - s)) * (1 + 0.08 * noise(t * 3 + seed + s * 3)) *
                 (g.side ? 0.5 + 0.5 * Math.min(1, s / 0.25) : 1);
        left.push([p[0] + ty / l * hw, p[1] - tx / l * hw]);
        right.push([p[0] - ty / l * hw, p[1] + tx / l * hw]);
        if (j === S) tips.push(p);
      }
      // sunk well into the head at the root (and in toward its middle, so the side ones don't
      // bulge out of its sides), so it grows out of it seamlessly
      var root = spine(0), inX = root[0] + (100 - root[0]) * 0.3;
      var pts = [[inX - g.w * 0.25, root[1] + 12]].concat(left.slice(0, S), [left[S]], right.slice(0, S).reverse(), [[inX + g.w * 0.25, root[1] + 12]]);
      d += ' ' + smooth(pts);
    });
    return d;
  }
  // a small flame broken off a tip: a teardrop, point up
  function sparkPath(x, y, r){
    return 'M' + x.toFixed(1) + ' ' + (y - r * 2.4).toFixed(1) + ' Q' + (x + r * 1.1).toFixed(1) + ' ' + (y - r).toFixed(1) + ' ' + (x + r).toFixed(1) + ' ' + y.toFixed(1) +
           ' A' + r.toFixed(2) + ' ' + r.toFixed(2) + ' 0 1 1 ' + (x - r).toFixed(1) + ' ' + y.toFixed(1) + ' Q' + (x - r * 1.1).toFixed(1) + ' ' + (y - r).toFixed(1) + ' ' + x.toFixed(1) + ' ' + (y - r * 2.4).toFixed(1) + 'Z';
  }
  // a closed, smooth curve through points (Catmull-Rom as cubics)
  function smooth(pts){
    var n = pts.length, f = function(v){ return v.toFixed(2); }, d = 'M' + f(pts[0][0]) + ' ' + f(pts[0][1]);
    for (var i = 0; i < n; i++){
      var a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n], e = pts[(i + 2) % n];
      d += ' C' + f(b[0] + (c[0] - a[0]) / 6) + ' ' + f(b[1] + (c[1] - a[1]) / 6) + ' ' +
                  f(c[0] - (e[0] - b[0]) / 6) + ' ' + f(c[1] - (e[1] - b[1]) / 6) + ' ' + f(c[0]) + ' ' + f(c[1]);
    }
    return d + 'Z';
  }
  // an eye: an ellipse cut by a slanted top lid and a bottom lid that can bow up (a smile)
  function eyePath(e, cx, cy, dir){   // dir: +1 when the inner corner is to the right
    var pts = [], N = 48, rx = Math.max(0.5, e.rx), ry = Math.max(0.5, e.ry);
    e = Object.assign({}, e, { rx:rx, ry:ry });
    for (var i = 0; i < N; i++){
      var th = i / N * Math.PI * 2;
      var x = cx + e.x + e.rx * Math.cos(th), y = cy + e.y + e.ry * Math.sin(th);
      var u = ((x - cx - e.x) / e.rx * dir + 1) / 2;                  // 0 outer corner .. 1 inner
      var top = cy + e.y + e.ry * (e.lout + (e.lin - e.lout) * u);
      var q = (x - cx - e.x) / e.rx;
      var bot = cy + e.y + e.ry * e.bot - e.ry * e.smile * (1 - q * q);
      y = Math.max(Math.min(y, bot), top);
      pts.push([x, y]);
    }
    return smooth(pts);
  }
  function mouthPath(m, dx){
    var y = 158 + m.y, c = 100 + (dx || 0), w = Math.max(0, m.w);
    return 'M' + (c - w).toFixed(1) + ' ' + y.toFixed(1) + ' Q' + c.toFixed(1) + ' ' + (y + m.top).toFixed(1) + ' ' + (c + w).toFixed(1) + ' ' + y.toFixed(1) +
           ' Q' + c.toFixed(1) + ' ' + (y + m.bottom).toFixed(1) + ' ' + (c - w).toFixed(1) + ' ' + y.toFixed(1) + 'Z';
  }
  function eyes(o, r){ return [Object.assign({}, EYE0, o), Object.assign({}, EYE0, o, r || {})]; }
  var FACES = {
    fierce:  { eyes: eyes({ rx:14, ry:10, lin:0.15, lout:-0.75 }), mouth: {} },
    calm:    { eyes: eyes({}), mouth: {} },
    happy:   { eyes: eyes({ rx:12, ry:12, bot:1, smile:1.3, y:2 }), mouth: { w:7, top:5, bottom:7, a:1 } },
    wow:     { eyes: eyes({ rx:11, ry:15, y:-2 }), mouth: { w:5, top:-6, bottom:7, a:1 } },
    sleepy:  { eyes: eyes({ rx:12, lin:0.3, lout:0.3, y:2 }), mouth: { w:4, a:1 } },
    sad:     { eyes: eyes({ lin:-0.75, lout:0.2, y:3 }), mouth: { w:7, top:-5, bottom:-5, y:2, a:1 } },
    squint:  { eyes: eyes({ rx:12, ry:3.5 }), mouth: { w:6, top:3, bottom:3, a:1 } },
    left:    { eyes: eyes({ x:-8 }), mouth: {} },
    right:   { eyes: eyes({ x:8 }), mouth: {} },
    up:      { eyes: eyes({ y:-8, ry:11 }), mouth: {} },
    smug:    { eyes: eyes({ rx:12, lin:0.2, lout:0.05 }), mouth: { w:7, top:2, bottom:4, a:1 } },
    wink:    { eyes: eyes({}, { rx:12, ry:12, bot:1, smile:1.3, y:2 }), mouth: { w:7, top:4, bottom:6, a:1 } },
    doubt:   { eyes: eyes({ lin:0.35, lout:0.35, rx:11 }, { lin:-0.5, lout:-0.5, ry:13 }), mouth: { w:5, top:-1, bottom:-1, a:1 } },
    furious: { eyes: eyes({ rx:13, ry:11, lin:0.5, lout:-0.55 }), mouth: { w:9, top:-3, bottom:5, a:1 } }
  };
  Object.keys(FACES).forEach(function(k){ FACES[k].mouth = Object.assign({}, MOUTH0, FACES[k].mouth); });

  const panel = document.getElementById('whois');
  const svg = panel && panel.querySelector('.whois-avatar svg');
  if (!svg) return;
  const flame = svg.querySelector('.flame'), body = svg.querySelector('.flame-body'), sparkEl = svg.querySelector('.flame-sparks');
  const core = svg.querySelector('.flame-core'), words = panel.querySelector('.whois-copy');
  const ash = svg.querySelector('.flame-ash'), ring = svg.querySelector('.flame-ring');
  const eyeEls = svg.querySelectorAll('.flame-eye'), mouthEl = svg.querySelector('.flame-mouth');
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STEP = 80, GAP_MS = 260;       // cursor travel per new face, and the least time between two
  const K = 170, DAMP = 23;            // the springs every value of the face rides on (~0.35s, a hair of overshoot)
  const KP = 60, DP = 12.5;            // the softer one it drifts toward the cursor on (~0.5s; it was 38 / 10.5)
  const REACH_X = 28, REACH_Y = 18;    // how far it drifts, in the 200-unit box (~27px across; the owner
                                       // asked for it to follow more: it was 11 / 7)
  const DRAG = 0.1, DRAG_MAX = 14;     // its tips trail by its speed times this, at most this far
  // leaving ABOUT, one quick connected move: the words fade (style.css .is-leaving) and FLARE_AT
  // in the flame flares up for FLARE_MS, then bursts; its shards turn to pixels PIX_AT (s) on,
  // the blocks start leaving BLOCKS_MS after the burst, over BLOCKS_OUT_MS (quicker than their
  // usual 600), and the pixels go in the same wave, just ahead of them (~0.85s, click to closed)
  const FLARE_AT = 60, FLARE_MS = 110, BLOCKS_MS = 215, BLOCKS_OUT_MS = 460, PIX_AT = 0.13;
  // the shards (THROWN, the share of them) are flung at the blocks, landing FLY_MIN..FLY_MAX s
  // after the burst, just before the blocks start to go
  const THROWN = 1, FLY_MIN = 0.13, FLY_MAX = 0.21;
  const SHARDS = 200, DUST = 80, EMBERS = 12;   // what it bursts into
  const names = Object.keys(FACES);

  // every number of the face (both eyes, the mouth, where it looks) is a spring heading for its
  // target, so a new face flows out of whatever the last one was doing, even halfway there
  function springs(o){ const s = {}; for (const k in o) s[k] = { x:o[k], v:0, to:o[k] }; return s; }
  const state = { eyes:[springs(FACES.fierce.eyes[0]), springs(FACES.fierce.eyes[1])],
                  mouth:springs(FACES.fierce.mouth), look:springs({ x:0, y:0 }) };
  const pos = springs({ x:0, y:0 });
  function aim(s, o){ for (const k in o) s[k].to = o[k]; }
  function snap(s){ for (const k in s){ s[k].x = s[k].to; s[k].v = 0; } }
  function all(){ return state.eyes.concat([state.mouth, state.look]); }
  function val(s){ const o = {}; for (const k in s) o[k] = s[k].x; return o; }

  let current = 'fierce', travel = 0, last = 0, px = null, py = null;
  let raf = 0, prev = 0, t = 0, stopAt = 0, dt = 0;
  // every so often a little flame breaks off a tip, rises and burns out
  let sparks = [], nextSpark = 0.4;
  function burn(){
    nextSpark -= dt;
    if (nextSpark <= 0 && tips.length && !flareAt){
      nextSpark = 0.25 + Math.random() * 0.55;
      const i = 2 + Math.floor(Math.random() * 3), tip = tips[i];   // from the three tall ones
      sparks.push({ x:tip[0], y:tip[1] + 4, age:0, life:0.55 + Math.random() * 0.35,
                    r:2.6 + Math.random() * 2, rise:18 + Math.random() * 16, vx:(Math.random() - 0.5) * 14 + TONGUES[i].lean * 10 });
    }
    let d = '';
    sparks = sparks.filter(function(p){
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) return false;
      const up = 1 - (1 - k) * (1 - k);                                   // quick off the tip, slowing
      d += sparkPath(p.x + p.vx * k + 2 * Math.sin(p.age * 9), p.y - p.rise * up, p.r * Math.pow(1 - k, 0.8)) + ' ';
      return true;
    });
    sparkEl.setAttribute('d', d);
  }

  // the burst: shards picked from inside the flame's own shape (so it reads as the shape breaking
  // apart) blow out from its middle (the ones from its tongues carried on up), with a puff of fine
  // dust and a few embers in the accent colour. Most are flung all the way to the black blocks
  // round the opening and land against them as pixels (black squares a third of a block, on the
  // blocks' own grid), each going when the block it hit goes, so the burst ends in the blocks and
  // leaves with them; the rest become pixels where they slow, and go as the blocks start to
  let flareAt = 0, burstAt = 0, flakes = [], seeds = [];
  let fx = 0, fy = 0, fr = 0;            // the flame's last drift and tilt (frozen at the burst)
  const SVGNS = 'http://www.w3.org/2000/svg';
  const ACCENT = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#B4371F';
  // where the pieces come from, picked as it starts to flare (one frame's work, out of the burst's)
  function pick(){
    const inside = typeof body.isPointInFill === 'function' && typeof DOMPoint === 'function'
      ? function(x, y){ return body.isPointInFill(new DOMPoint(x, y)); }
      : function(x, y){ return Math.hypot((x - 100) / 52, (y - 125) / 62) < 1; };
    seeds = [];
    for (let tries = 0; seeds.length < SHARDS + DUST && tries < (SHARDS + DUST) * 5; tries++){
      const x = 18 + Math.random() * 164, y = Math.random() * 186;
      if (inside(x, y)) seeds.push([x, y]);
    }
  }
  function add(tag, attrs){
    const el = document.createElementNS(SVGNS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    ash.appendChild(el);
    return el;
  }
  // a broken shard: 3 to 5 corners at uneven distances round its middle
  function shard(size){
    const n = 3 + Math.floor(Math.random() * 3), a0 = Math.random() * 6.28;
    let d = '';
    for (let i = 0; i < n; i++){
      const a = a0 + i / n * 6.28 + (Math.random() - 0.5) * 0.9, r = size * (0.5 + Math.random() * 0.5);
      d += (i ? 'L' : 'M') + (Math.cos(a) * r).toFixed(2) + ' ' + (Math.sin(a) * r).toFixed(2);
    }
    return d + 'Z';
  }
  // the blocks' grid (About pixels shares it as panel.pixelGrid), in the svg's own units: where it
  // starts and the size of a pixel (a third of a block). The ash layer sits outside the drifting, tilting flame, so it's square to it
  let grid = null;
  function measure(){
    const r = svg.getBoundingClientRect(), pr = panel.getBoundingClientRect(), u = r.width / 200;
    const g = panel.pixelGrid || { x0:0, y0:0, cell:18 };
    grid = { u:u, ox:(pr.left + g.x0 - r.left) / u, oy:(pr.top + g.y0 - r.top) / u, cell:g.cell / 3 / u,
             sx:r.left - pr.left, sy:r.top - pr.top };   // the svg's corner in the panel's px
  }
  // the corner of the cell a point is in
  function snapTo(v, o){ return o + Math.floor((v - o) / grid.cell) * grid.cell; }
  function explode(scale){
    measure();
    const c = Math.cos(fr * Math.PI / 180), s = Math.sin(fr * Math.PI / 180);
    // from the flame's own units (flared from its base, tilted round it, drifted) into the svg's
    const at = function(p){
      const x = 100 + (p[0] - 100) * scale - 100, y = 182 + (p[1] - 182) * scale - 182;
      return [100 + x * c - y * s + fx, 182 + x * s + y * c + fy];
    };
    const mid = at([100, 130]);
    const out = function(p, lo, hi){
      const dx = p[0] - mid[0], dy = p[1] - mid[1], d = Math.hypot(dx, dy) || 1;
      const speed = (lo + Math.random() * (hi - lo)) * (0.55 + 0.45 * Math.min(1, d / 60));
      return [dx / d * speed + (Math.random() - 0.5) * 50, dy / d * speed - 30 - Math.random() * 30 - (p[1] < mid[1] - 30 ? 60 : 0)];
    };
    flakes = [];
    const exitAt = burstAt + BLOCKS_MS;
    seeds.forEach(function(sd, i){
      const p = at(sd), dust = i >= SHARDS, v = out(p, dust ? 220 : 200, dust ? 460 : 430);
      const el = dust ? add('circle', { r:(0.7 + Math.random() * 0.9).toFixed(2), fill:'#17181C' })
                      : add('path', { d:shard(2.4 + Math.random() * 3.2), fill:'#17181C' });
      const f = { el:el, kind:dust ? 'dust' : 'shard', x:p[0], y:p[1], vx:v[0], vy:v[1],
                  a:Math.random() * 360, spin:(Math.random() - 0.5) * 900, age:0,
                  life:dust ? 0.22 + Math.random() * 0.18 : 1, ph:Math.random() * 6.3,
                  pixAt:PIX_AT * (0.7 + Math.random() * 0.6), goneAt:exitAt + Math.random() * 90 };
      // most shards are thrown at the blocks: along their way out to the first block there, to
      // land against it as a pixel, and go when that block goes
      if (!dust && panel.pixelHit && Math.random() < THROWN){
        const sp = Math.hypot(v[0], v[1]) || 1, dx = v[0] / sp, dy = v[1] / sp;
        const X = grid.sx + p[0] * grid.u, Y = grid.sy + p[1] * grid.u;
        const hit = panel.pixelHit(X, Y, dx, dy);
        if (hit){
          const back = hit.d - grid.cell * grid.u * (0.3 + Math.random() * 1.4);   // just short of it
          f.tx = (X + dx * back - grid.sx) / grid.u; f.ty = (Y + dy * back - grid.sy) / grid.u;
          f.x0 = p[0]; f.y0 = p[1];
          f.fly = FLY_MIN + Math.random() * (FLY_MAX - FLY_MIN);
          f.goneAt = exitAt + (1 - hit.k) * BLOCKS_OUT_MS;
          f.kind = 'thrown';
          // most land as a pixel, a third of a block; some as two thirds; some as a whole block,
          // so the black visibly grows where the burst hits it
          const r = Math.random();
          f.size = r < 0.5 ? 1 : r < 0.8 ? 2 : 3;
        }
      }
      flakes.push(f);
    });
    for (let i = 0; i < EMBERS; i++){
      const p = at(seeds[Math.floor(Math.random() * seeds.length)] || [100, 120]), v = out(p, 180, 320);
      flakes.push({ el:add('circle', { r:(1.3 + Math.random() * 1).toFixed(2), fill:ACCENT }), kind:'ember',
                    x:p[0], y:p[1], vx:v[0] * 0.8, vy:v[1] - 60, a:0, spin:0, age:0, life:0.3 + Math.random() * 0.2, ph:Math.random() * 6.3 });
    }
  }
  // a shard becomes a pixel: a black square on the blocks' grid, a third of a block
  // (a bigger one sits on the grid of its own size, so a whole one lines up with the blocks)
  function pixel(p){
    const n = p.size || 1, c = grid.cell * n;
    p.el.setAttribute('d', 'M0 0h' + c.toFixed(3) + 'v' + c.toFixed(3) + 'h-' + c.toFixed(3) + 'Z');
    p.el.setAttribute('fill', '#0b0b0b');
    p.vx = p.vy = 0;
    p.kind = 'pixel';
    const x = grid.ox + Math.floor((p.x - grid.ox) / c) * c, y = grid.oy + Math.floor((p.y - grid.oy) / c) * c;
    p.el.setAttribute('transform', 'translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ')');
  }
  function drift(){
    const now = performance.now();
    flakes = flakes.filter(function(p){
      p.age += dt;
      if (p.kind === 'pixel'){
        // a pixel stays put, then blinks out with its block (or as the blocks start to go)
        if (now >= p.goneAt){ p.el.remove(); return false; }
        return true;
      }
      const k = p.age / p.life;
      if (k >= 1 && p.kind !== 'shard'){ p.el.remove(); return false; }
      const drag = Math.exp(-dt * (p.kind === 'ember' ? 3 : 6));         // the blast dies off fast
      p.vx *= drag; p.vy = p.vy * drag - (p.kind === 'shard' ? 20 : 50) * dt;
      p.x += (p.vx + (p.kind === 'ember' ? 6 : 10) * Math.sin(p.age * 7 + p.ph)) * dt; p.y += p.vy * dt;
      if (p.kind === 'ember'){
        p.el.setAttribute('transform', 'translate(' + p.x.toFixed(2) + ' ' + p.y.toFixed(2) + ') scale(' + (1 - k * 0.6).toFixed(3) + ')');
        p.el.setAttribute('opacity', ((1 - smoothstep(0.4, 1, k)) * (0.75 + 0.25 * Math.sin(p.age * 40 + p.ph))).toFixed(3));
        return true;
      }
      if (p.kind === 'thrown'){
        // flung at the blocks, fast then slowing as it gets there, spinning down; there it
        // becomes a pixel against the block it hit
        const k = Math.min(1, p.age / p.fly), e = 1 - Math.pow(1 - k, 3);
        p.x = p.x0 + (p.tx - p.x0) * e; p.y = p.y0 + (p.ty - p.y0) * e;
        if (k >= 1){ pixel(p); return true; }
        p.a += p.spin * (1 - e) * dt;
        p.el.setAttribute('transform', 'translate(' + p.x.toFixed(2) + ' ' + p.y.toFixed(2) + ') rotate(' + p.a.toFixed(1) + ')');
        return true;
      }
      if (p.kind === 'dust'){
        p.el.setAttribute('transform', 'translate(' + p.x.toFixed(2) + ' ' + p.y.toFixed(2) + ')');
        p.el.setAttribute('opacity', (1 - k).toFixed(3));
        return true;
      }
      // the rest turn into pixels where they are, and go as the blocks start to
      if (p.age >= p.pixAt){ pixel(p); return true; }
      p.a += p.spin * dt; p.spin *= drag;
      p.el.setAttribute('transform', 'translate(' + p.x.toFixed(2) + ' ' + p.y.toFixed(2) + ') rotate(' + p.a.toFixed(1) + ')');
      return true;
    });
  }

  function smoothstep(a, b, x){ x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function setFace(name){
    current = name;
    aim(state.eyes[0], FACES[name].eyes[0]); aim(state.eyes[1], FACES[name].eyes[1]); aim(state.mouth, FACES[name].mouth);
    if (still) all().forEach(snap);
  }
  function draw(){
    const L = val(state.look), m = val(state.mouth);
    const e0 = val(state.eyes[0]), e1 = val(state.eyes[1]);
    e0.x += L.x; e0.y += L.y; e1.x += L.x; e1.y += L.y; m.y += L.y;
    eyeEls[0].setAttribute('d', eyePath(e0, 82, 138, 1));
    eyeEls[1].setAttribute('d', eyePath(e1, 118, 138, -1));
    mouthEl.setAttribute('d', mouthPath(m, L.x));
    mouthEl.setAttribute('opacity', Math.max(0, Math.min(1, m.a)).toFixed(3));
    const clamp = function(v){ return Math.max(-DRAG_MAX, Math.min(DRAG_MAX, v)); };
    // leaving: it flares (swells from its base, tongues surging, flickering wild), then bursts;
    // the shape fades out under the flakes in the first few frames of the burst, and a faint ring
    // goes out from it
    const now = performance.now();
    const f = flareAt ? smoothstep(0, 1, Math.min(1, (now - flareAt) / FLARE_MS)) : 0;
    if (flareAt && !burstAt && f >= 1){ burstAt = now; explode(1 + 0.1 * f); sparks = []; }
    const b = burstAt ? (now - burstAt) / 1000 : 0;
    const sc = 1 + 0.1 * f * f, shake = burstAt ? 0 : 1.6 * f * Math.sin(now * 0.11);   // trembling as it swells
    core.setAttribute('transform', f ? 'translate(' + (100 + shake).toFixed(2) + ' 182) scale(' + sc.toFixed(3) + ') translate(-100 -182)' : '');
    core.setAttribute('opacity', burstAt ? Math.max(0, 1 - b / 0.06).toFixed(3) : '1');
    if (burstAt){
      const r = Math.min(1, b / 0.38), e = 1 - Math.pow(1 - r, 3);
      ring.setAttribute('r', (34 + 70 * e).toFixed(1));
      ring.setAttribute('stroke-width', (3 * (1 - e) + 0.4).toFixed(2));
      ring.setAttribute('opacity', (0.3 * (1 - r)).toFixed(3));
    }
    if (!burstAt || b < 0.07) body.setAttribute('d', flamePath(t, clamp(-pos.x.v * DRAG), clamp(-pos.y.v * DRAG), 1 + 0.3 * f, f));
    if (!still){ burn(); drift(); }
    // never quite still: a slow bob and rock from its base; drifted toward the cursor, tilted into it
    // (held where it was once it bursts, so the ash doesn't follow the cursor)
    if (!burstAt && !still){
      fx = pos.x.x + 1.2 * Math.sin(t * 0.7); fy = pos.y.x + 2.2 * Math.sin(t * 1.6);
      fr = 1.6 * Math.sin(t * 1.1) + pos.x.x * 0.25 + pos.x.v * 0.04;
      flame.setAttribute('transform', 'translate(' + fx.toFixed(2) + ' ' + fy.toFixed(2) + ') rotate(' + fr.toFixed(2) + ' 100 182)');
    }
  }
  function frame(now){
    dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    t += dt;
    all().forEach(function(s){ for (const k in s){ const p = s[k];
      p.v += (K * (p.to - p.x) - DAMP * p.v) * dt; p.x += p.v * dt; } });
    for (const k in pos){ const p = pos[k]; p.v += (KP * (p.to - p.x) - DP * p.v) * dt; p.x += p.v * dt; }
    draw();
    if (panel.classList.contains('is-open') || now < stopAt) raf = requestAnimationFrame(frame);
    else raf = 0;
  }
  function run(){ if (still){ draw(); return; } if (!raf){ prev = performance.now(); raf = requestAnimationFrame(frame); } }

  window.addEventListener('mousemove', function(e){
    if (!panel.classList.contains('is-open')){ px = null; return; }
    // the eyes look toward the cursor and the flame drifts a little that way (from where it
    // rests, so its own drift doesn't feed back)
    const r = svg.getBoundingClientRect(), u = r.width / 200;
    const dx = e.clientX - (r.left + r.width / 2 - pos.x.x * u), dy = e.clientY - (r.top + r.height * 0.69 - pos.y.x * u);
    const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 300);
    aim(state.look, { x:dx / d * 7 * k, y:dy / d * 5 * k });
    if (still) snap(state.look);
    else aim(pos, { x:dx / d * REACH_X * k, y:dy / d * REACH_Y * k });
    if (px !== null) travel += Math.hypot(e.clientX - px, e.clientY - py);
    px = e.clientX; py = e.clientY;
    const now = performance.now();
    if (travel >= STEP && now - last >= GAP_MS){
      travel = 0; last = now;
      let n; do { n = names[Math.floor(Math.random() * names.length)]; } while (n === current);
      setFace(n);
    }
    run();
  }, { passive:true });

  // leaving: the pop-up code calls panel.exit (About pixels' blocks going back out) and closes
  // when it's done; ahead of that, the words fade and the flame flares and bursts
  const blocksOut = panel.exit;
  panel.exit = function(){
    const rest = function(){ return blocksOut ? blocksOut(still ? undefined : BLOCKS_OUT_MS) : undefined; };
    if (still || !panel.classList.contains('is-open')) return Promise.resolve().then(rest);
    words.classList.add('is-leaving');     // (on the words, not the panel: About pixels restarts on any panel class change)
    return new Promise(function(done){
      setTimeout(function(){
        pick();
        flareAt = performance.now();
        setFace('furious');                // it screws its face up as it flares
        run();
        setTimeout(done, FLARE_MS + BLOCKS_MS);
      }, FLARE_AT);
    }).then(rest);
  };

  // back to its own face, whole and lit, for next time
  function reset(){
    setFace('fierce'); aim(state.look, { x:0, y:0 }); aim(pos, { x:0, y:0 }); all().forEach(snap); snap(pos);
    sparks = []; dt = 0; flareAt = burstAt = 0; words.classList.remove('is-leaving');
    flakes.forEach(function(p){ p.el.remove(); }); flakes = []; ring.setAttribute('opacity', '0');
    draw();
  }
  // runs only while ABOUT is open (and through its fade out); reset once it's out of sight, or
  // at once if ABOUT opens again before that
  new MutationObserver(function(){
    if (panel.classList.contains('is-open')){ if (flareAt) reset(); run(); return; }
    travel = 0; px = null; stopAt = performance.now() + 700;
    setTimeout(function(){ if (!panel.classList.contains('is-open')) reset(); }, 700);
  }).observe(panel, { attributes:true, attributeFilter:['class'] });
})();
