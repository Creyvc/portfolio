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
      // all over a quarter quicker than they first were (the owner asked for faster, twice)
      const DRAW  = 550;    // the line strikes left to right
      const INK   = 305;    // and floods down into the dot
      const HOLD  = 270;    // which then sits alone
      const SPLIT = 1280;   // comes apart, squares off and colours up, all as one
      const PAUSE = 315;    // the resolved column rests
      const OPEN  = 1270;   // column -> row, zooming the rest of the way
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
  const links = document.querySelectorAll('header .home-nav, header .home-name, .close-label');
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
    // the sky waits behind PLAYGROUND, WORK and CONTACT ("Home space")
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
  const HEAD_UP_AFTER = 80, MAP_OUT_AT_MS = 180, BACK_AT_MS = 360, EXTRAS_OUT_MS = 460, FLY_BACK_MS = 1120;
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
    // scrolled down the project, its logo and name go up out of their masks (the CSS moves them)
    function headUp(){ detail.classList.toggle('is-head-up', detail.scrollTop > HEAD_UP_AFTER); }
    detail.addEventListener('scroll', headUp, { passive:true });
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
      if (detail.classList.contains('is-head-up')) all.shift();   // the logo and name are up already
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
        detail.classList.remove('is-on', 'is-head-up');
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

/* Home space: deep space behind the header, the owner's "galaxy scope" (2026-12-20; it took the
   place of the walkers). Three depths of stars, the near ones drifting most, laid thickest
   along a faint band of the galaxy with nebula haze in it, a shooting star now and then, and a
   planet half beyond each side or corner of the window that has a room beyond it ("Space"
   puts them on the canvas as .doors). The view follows the aim a little: Space keeps where
   the pointer is on the canvas (.aim: x and y -1 to 1 from the middle, the door it's locking
   on and how far, 0 to 1), and the layers slide against it, the nearest most, so aiming right
   brings the right-hand planet in; the planet locked on swells, comes in and glows. Home
   scroll sets .view (zoom 1 to 0.12, ink 1 to 0): the planets go back out beyond the edges and
   the sky dims to a few stars behind the quote. Waits while home's away or a pop-up hides it.
   Reduced motion: the sky holds still (no drift, twinkle or shooting stars). */
(function(){
  const canvas = document.querySelector('.home-space');
  if (!canvas) return;
  const html = document.documentElement;
  const ctx = canvas.getContext('2d');
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  canvas.view = canvas.view || { zoom:1, ink:1 };
  canvas.aim = canvas.aim || { x:0, y:0, dir:null, to:null, lock:0 };
  canvas.doors = canvas.doors || [];
  const SKY = '#05060b';
  const PAD = 90;                  // px of sky beyond each edge, for the drift
  const DRIFT = [7, 18, 38];       // px each layer slides at full aim, far to near
  const PLANET_DRIFT = 56;         // and the planets, nearest of all
  const FOLLOW = 0.32;             // s to cover ~63% of the way to the aim
  const DIM = 0.22;                // how much of the sky stays behind the quote
  // each room's planet: its shadow side and its lit side, after the room itself (journey's
  // oxblood pixel field, work's slate, Sole Vault's orange for playground, about's paper,
  // contact's Instagram violet); playground's has a ring
  const LOOK = {
    journey:   ['#1c0b0b', '#b0553f'],
    lab:       ['#0d131c', '#8da4bd'],
    playground:['#200d05', '#ed733b', 'ring'],
    about:     ['#12151b', '#dfe5ec'],
    contact:   ['#130a1d', '#b07ad6']
  };
  const rand = (a, b) => a + Math.random() * (b - a);
  const gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += Math.random(); return (u - 3) / 1.22; };
  const clamp01 = t => Math.min(1, Math.max(0, t));
  const smooth = t => t * t * (3 - 2 * t);
  let W = 0, H = 0, dpr = 1, R = 80, layers = [], haze = null, twinkles = [], planets = {}, font = 'monospace';

  function sheet(w, h, scale){
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * scale); c.height = Math.ceil(h * scale);
    const g = c.getContext('2d');
    g.scale(scale, scale);
    return [c, g];
  }
  // a star: a dot, and the brighter ones a soft halo
  function star(g, x, y, r, a, tint){
    if (r > 1.3){
      const halo = g.createRadialGradient(x, y, 0, x, y, r * 4);
      halo.addColorStop(0, 'rgba(' + tint + ',' + (a * 0.35) + ')');
      halo.addColorStop(1, 'rgba(' + tint + ',0)');
      g.fillStyle = halo;
      g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
    }
    g.fillStyle = 'rgba(' + tint + ',' + a + ')';
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  const TINTS = ['255,255,255', '255,255,255', '214,226,255', '190,208,255', '255,236,214'];

  // the band of the galaxy, across the window at a tilt: a point near it, for the stars thickest there
  const BAND = -0.42;              // rad
  function nearBand(w, h, spread){
    const along = rand(-0.75, 0.75) * Math.hypot(w, h), off = gauss() * spread;
    return [w / 2 + Math.cos(BAND) * along - Math.sin(BAND) * off, h / 2 + Math.sin(BAND) * along + Math.cos(BAND) * off];
  }

  function build(){
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    R = Math.max(56, Math.min(118, Math.min(W, H) * 0.1));
    font = getComputedStyle(document.body).fontFamily || 'monospace';
    const w = W + PAD * 2, h = H + PAD * 2, area = w * h;
    // the haze: the band's glow and a few clouds of colour in it, soft enough at half size
    const [hz, hg] = sheet(w, h, 0.5);
    hg.save(); hg.translate(w / 2, h / 2); hg.rotate(BAND);
    const glow = hg.createLinearGradient(0, -h * 0.32, 0, h * 0.32);
    glow.addColorStop(0, 'rgba(90,100,170,0)');
    glow.addColorStop(0.5, 'rgba(96,108,178,0.11)');
    glow.addColorStop(1, 'rgba(90,100,170,0)');
    hg.fillStyle = glow; hg.fillRect(-w, -h * 0.32, w * 2, h * 0.64);
    hg.restore();
    [['104,66,170', 0.17], ['40,120,150', 0.13], ['150,60,100', 0.08], ['70,90,190', 0.12]].forEach(function(c){
      for (let i = 0; i < 2; i++){
        const [x, y] = nearBand(w, h, h * 0.12), r = rand(0.18, 0.36) * Math.max(w, h);
        const cloud = hg.createRadialGradient(x, y, 0, x, y, r);
        cloud.addColorStop(0, 'rgba(' + c[0] + ',' + c[1] + ')');
        cloud.addColorStop(1, 'rgba(' + c[0] + ',0)');
        hg.fillStyle = cloud; hg.fillRect(x - r, y - r, r * 2, r * 2);
      }
    });
    haze = hz;
    // the stars, far to near: many and faint, then fewer, bigger and brighter
    const KINDS = [[area / 1500, 0.35, 0.9, 0.18, 0.65, 0.6], [area / 9000, 0.6, 1.3, 0.45, 0.9, 0.35], [area / 42000, 1.0, 1.9, 0.75, 1, 0.15]];
    twinkles = [];
    layers = KINDS.map(function(k, depth){
      const [c, g] = sheet(w, h, dpr);
      for (let i = 0; i < k[0]; i++){
        const banded = Math.random() < k[5];
        const [x, y] = banded ? nearBand(w, h, h * 0.13) : [Math.random() * w, Math.random() * h];
        const r = rand(k[1], k[2]) * (Math.random() < 0.04 ? 1.6 : 1);
        const a = rand(k[3], k[4]), tint = TINTS[(Math.random() * TINTS.length) | 0];
        star(g, x, y, r, a, tint);
        if (depth && Math.random() < 0.12) twinkles.push({ x:x, y:y, r:r * 1.1, depth:depth, tint:tint, ph:rand(0, 6.28), sp:rand(0.6, 2.2) });
      }
      return c;
    });
    // the planets, each lit from the middle of the window, so its lit side faces in
    planets = {};
    canvas.doors.forEach(function(d){ planets[d.name] = planet(d); });
  }

  function planet(d){
    const look = LOOK[d.name] || ['#111', '#999'];
    const size = R * 3.4, [c, g] = sheet(size, size, dpr), m = size / 2;
    const len = Math.hypot(d.dir[0], d.dir[1]) || 1, lx = -d.dir[0] / len, ly = -d.dir[1] / len;
    // the atmosphere, a thin glow round it
    const air = g.createRadialGradient(m, m, R * 0.96, m, m, R * 1.32);
    air.addColorStop(0, hexA(look[1], 0.38)); air.addColorStop(1, hexA(look[1], 0));
    g.fillStyle = air; g.fillRect(0, 0, size, size);
    g.save();
    g.beginPath(); g.arc(m, m, R, 0, Math.PI * 2); g.clip();
    const body = g.createRadialGradient(m + lx * R * 0.45, m + ly * R * 0.45, R * 0.05, m, m, R * 1.05);
    body.addColorStop(0, look[1]); body.addColorStop(0.55, mix(look[1], look[0], 0.55)); body.addColorStop(1, look[0]);
    g.fillStyle = body; g.fillRect(m - R, m - R, R * 2, R * 2);
    // bands across it, faint, at a slight tilt
    g.translate(m, m); g.rotate(0.35 * (d.dir[0] || 1));
    for (let i = 0; i < 7; i++){
      g.fillStyle = hexA(i % 2 ? look[0] : look[1], rand(0.05, 0.14));
      g.fillRect(-R, -R + (i + rand(0, 0.6)) * (R * 2 / 7), R * 2, rand(0.06, 0.16) * R);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // night side: the far half falls away into shadow
    const night = g.createRadialGradient(m + lx * R * 0.6, m + ly * R * 0.6, R * 0.5, m + lx * R * 0.6, m + ly * R * 0.6, R * 1.9);
    night.addColorStop(0, 'rgba(0,0,0,0)'); night.addColorStop(1, 'rgba(2,3,8,0.92)');
    g.fillStyle = night; g.fillRect(0, 0, size, size);
    g.restore();
    if (look[2] === 'ring'){
      g.save(); g.translate(m, m); g.rotate(-0.38); g.scale(1, 0.26);
      g.lineWidth = R * 0.09; g.strokeStyle = hexA(look[1], 0.55);
      g.beginPath(); g.arc(0, 0, R * 1.42, Math.PI * 1.02, Math.PI * 1.98, true); g.stroke();
      g.lineWidth = R * 0.035; g.strokeStyle = hexA('#ffffff', 0.25);
      g.beginPath(); g.arc(0, 0, R * 1.6, Math.PI * 1.02, Math.PI * 1.98, true); g.stroke();
      g.restore();
    }
    return { sheet:c, size:size, look:look };
  }
  function hexA(hex, a){
    const n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function mix(h1, h2, t){
    const a = parseInt(h1.slice(1), 16), b = parseInt(h2.slice(1), 16);
    const ch = s => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
    return 'rgb(' + ch(16) + ',' + ch(8) + ',' + ch(0) + ')';
  }

  // a shooting star now and then, somewhere in the upper sky, going down and across
  let meteor = null, nextMeteor = performance.now() + rand(3500, 7000);
  function newMeteor(){
    const left = Math.random() < 0.5;
    return { x:rand(0.15, 0.85) * W, y:rand(0.05, 0.45) * H, vx:(left ? -1 : 1) * rand(700, 1000), vy:rand(260, 420), t:0, life:rand(0.6, 0.9) };
  }

  const cam = { x:0, y:0 };
  let doorsKey = '';
  function paint(now, dt){
    const view = canvas.view, aim = canvas.aim;
    // the planets to show (Space may set them after this starts)
    const key = canvas.doors.map(d => d.name).join();
    if (key !== doorsKey){ doorsKey = key; planets = {}; canvas.doors.forEach(d => { planets[d.name] = planet(d); }); }
    if (!calm){
      const k = 1 - Math.exp(-dt / FOLLOW);
      cam.x += (aim.x - cam.x) * k; cam.y += (aim.y - cam.y) * k;
    }
    const ink = clamp01(view.ink), sky = DIM + (1 - DIM) * ink;
    const out = 1 - clamp01((view.zoom - 0.12) / 0.88);      // 0 at the top, 1 all the way down
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = SKY; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // the layers, each slid against the aim by its own depth
    ctx.globalAlpha = sky;
    ctx.drawImage(haze, -PAD - cam.x * DRIFT[0] * 0.6, -PAD - cam.y * DRIFT[0] * 0.6, W + PAD * 2, H + PAD * 2);
    layers.forEach(function(layer, i){
      ctx.drawImage(layer, -PAD - cam.x * DRIFT[i], -PAD - cam.y * DRIFT[i], W + PAD * 2, H + PAD * 2);
    });
    if (!calm){
      const t = now / 1000;
      twinkles.forEach(function(s){
        const a = Math.max(0, Math.sin(t * s.sp + s.ph)) * 0.75;
        if (a < 0.05) return;
        ctx.globalAlpha = sky * a;
        ctx.fillStyle = 'rgb(' + s.tint + ')';
        const x = s.x - PAD - cam.x * DRIFT[s.depth], y = s.y - PAD - cam.y * DRIFT[s.depth];
        ctx.fillRect(x - s.r * 2.2, y - 0.5, s.r * 4.4, 1);
        ctx.fillRect(x - 0.5, y - s.r * 2.2, 1, s.r * 4.4);
      });
      if (!meteor && now > nextMeteor) meteor = newMeteor();
      if (meteor){
        meteor.t += dt;
        const p = meteor.t / meteor.life;
        if (p >= 1){ meteor = null; nextMeteor = now + rand(5000, 11000); }
        else {
          const x = meteor.x + meteor.vx * meteor.t, y = meteor.y + meteor.vy * meteor.t;
          const tail = ctx.createLinearGradient(x, y, x - meteor.vx * 0.12, y - meteor.vy * 0.12);
          tail.addColorStop(0, 'rgba(255,255,255,' + (Math.sin(p * Math.PI) * 0.9) + ')');
          tail.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.globalAlpha = sky; ctx.strokeStyle = tail; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - meteor.vx * 0.12, y - meteor.vy * 0.12); ctx.stroke();
        }
      }
    }
    // the planets, half beyond their edges, coming in as they're aimed at, further as they're
    // locked on, and going back out as the page scrolls on
    ctx.globalAlpha = 1;
    canvas.doors.forEach(function(d){
      const p = planets[d.name]; if (!p) return;
      const lock = aim.to === d.name ? smooth(clamp01(aim.lock)) : 0;
      const [dx, dy] = d.dir;
      const beyond = (dy < 0 && !dx ? 0.82 : 0.34) + out * 1.5 - lock * 0.3;   // the top one's up past the header
      const cx = W / 2 + dx * (W / 2 + R * beyond) - cam.x * PLANET_DRIFT;
      const cy = H / 2 + dy * (H / 2 + R * beyond) - cam.y * PLANET_DRIFT;
      const s = (1 + lock * 0.1) * p.size;
      ctx.globalAlpha = ink;
      if (lock > 0){
        const r = R * (1.5 + lock * 0.5);
        const halo = ctx.createRadialGradient(cx, cy, R * 0.8, cx, cy, r);
        halo.addColorStop(0, hexA(p.look[1], 0.35 * lock)); halo.addColorStop(1, hexA(p.look[1], 0));
        ctx.fillStyle = halo; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
      ctx.drawImage(p.sheet, cx - s / 2, cy - s / 2, s, s);
      // its name, just inside the window from it (the bottom one's beside it, clear of the
      // scroll cue), brighter while it's locked on
      const len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      const gap = R * (1 + lock * 0.1) + 16;
      let tx = cx - ux * gap, ty = cy - uy * gap;
      if (dy > 0 && !dx){ tx = cx + R * 0.95 + 14; ty = H - 18; }
      tx = Math.min(W - 16, Math.max(16, tx)); ty = Math.min(H - 16, Math.max(16, ty));
      ctx.font = '500 11px ' + font;
      ctx.textAlign = dy > 0 && !dx ? 'left' : dx > 0 ? 'right' : dx < 0 ? 'left' : 'center';
      ctx.textBaseline = dy > 0 ? 'bottom' : dy < 0 ? 'top' : 'middle';
      ctx.fillStyle = 'rgba(230,234,242,' + (0.42 + lock * 0.58) * ink + ')';
      ctx.fillText(d.label, tx, ty);
    });
    ctx.globalAlpha = 1;
  }

  build();
  let last = 0;
  window.addEventListener('resize', function(){ build(); if (calm) paint(performance.now(), 0); });
  (function frame(now){
    requestAnimationFrame(frame);
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
    last = now;
    // home away in a room, or a pop-up over it: the sky waits
    if (html.classList.contains('away') || html.classList.contains('steps-off') || document.hidden) return;
    paint(now, dt);
  })(performance.now());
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
  let cells = [], edge = [], raf = 0, timer = 0, ratio = 1, level = 0;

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

  // the pop-up code calls this to close ABOUT: the blocks fly back out first
  panel.exit = function(){
    clearInterval(timer);
    if (still || !cells.length) return Promise.resolve();
    return sweep(0, OUT_MS);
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
   up out of their masks with the first of the scroll, item by item from the left, and the sky
   ("Home space") draws back: the planets go out beyond the edges and the stars dim, till,
   short of the bottom, there are only a few faint ones; scrolling a little further, the quote
   comes up in the middle, line by line through masks. All of it runs on one smoothed scroll,
   so it's always in step, either way, at any speed: scrolling back up, the planets come back
   and the header comes down with the last of it. With reduced motion it
   follows the scroll exactly. A reload starts at the top. */
(function(){
  const stage = document.querySelector('.home-stage');
  const steps = document.querySelector('.home-space');
  const header = document.querySelector('header');
  const cue = document.querySelector('.home-scroll');
  const quote = document.querySelector('.home-quote');
  if (!stage || !steps || !header) return;
  const html = document.documentElement;
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // each step at the same distance down the page as ever, now that the page (.home-stage, 270vh)
  // runs on past the quote: these are of the way down it
  const HEAD = 0.089;                  // of the way down, the header's gone by
  const CUE = 0.036;                   // and the scroll cue, sooner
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
  let shown = -1, raf = 0, last = 0;
  function aim(){
    const room = html.scrollHeight - innerHeight;
    return room > 0 ? clamp01(scrollY / room) : 0;
  }
  function apply(){
    html.classList.toggle('home-scrolled', shown > 0);
    header.style.setProperty('--up', ease(clamp01(shown / HEAD)).toFixed(4));
    if (cue) cue.style.setProperty('--cue', ease(clamp01(shown / CUE)).toFixed(4));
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
    apply();
    if (shown !== to) raf = requestAnimationFrame(tick);
    else last = 0;
  }
  window.addEventListener('scroll', function(){ if (!raf) raf = requestAnimationFrame(tick); }, { passive:true });
  tick();
})();

/* Space (home): the whole site as one plane, after the owner's map, all of it in home: journey
   above home, work (lab.html) to its left, playground to its right, about below it, contact
   below playground (about's right; from home, its bottom-right corner). Each page is a room
   the size of the window, beside home, the page itself in a frame (page.html?room, loaded when
   first wanted).
   At home the pointer is a scope (2026-12-20, the owner's "galaxy scope"): a reticle in place
   of the cursor, and the sky ("Home space") drifting a little after it. Bring it to a side
   or corner with a room beyond, where that room's planet is, and it locks on: the ring round
   the reticle fills and the planet swells; stay till it's full and it jumps there; leave
   before and nothing happens. The top's only a thin strip, for the header's sake. In a room,
   the sides back are strips with a hint, a name and a line filling, as before.
   Every move between rooms is a hyperspace jump (a canvas over everything): the stars stretch
   into streaks rushing towards that side, speed up into a white-out, and the new room is
   there as it clears. Home's JOURNEY link and the pop-ups' links to the rooms jump there too,
   and a room's [CLOSE] jumps home. Not while a pop-up or a project is open. The address keeps
   the room (#journey). Reduced motion: no jump, the room is simply there. */
(function(){
  const html = document.documentElement;
  if (!document.body || !document.body.classList.contains('home') || window.top !== window) return;
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ROOMS = {
    index:[1, 1, 'HOME', ''], journey:[1, 0, 'JOURNEY', 'journey.html'], lab:[0, 1, 'WORK', 'lab.html'],
    playground:[2, 1, 'PLAYGROUND', 'playground.html'], about:[1, 2, 'ABOUT', 'about.html'], contact:[2, 2, 'CONTACT', 'contact.html']
  };
  const PAGES = {};
  Object.keys(ROOMS).forEach(n => { if (ROOMS[n][3]) PAGES[ROOMS[n][3]] = n; });
  // which rooms open onto which: through shared sides, and from home contact by its corner
  const DOORS = {
    index:['journey', 'lab', 'playground', 'about', 'contact'], journey:['index'], lab:['index'],
    playground:['index'], about:['index', 'contact'], contact:['about']
  };
  const DWELL_MS = 650;            // a room's side strip
  const LOCK_MS = 850;             // the scope's lock-on, at home
  const EDGE = 72, TOP = 14, CORNER = 150;   // px: how near a side, the top, a corner, counts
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

  let cur = 'index';
  function neighbour(key){
    const d = key.split(',').map(Number), c = ROOMS[cur];
    return DOORS[cur].find(n => ROOMS[n][0] === c[0] + d[0] && ROOMS[n][1] === c[1] + d[1]) || null;
  }

  // the planets home's sky shows: one for each of home's doors, on its side
  const sky = document.querySelector('.home-space');
  if (sky){
    const c = ROOMS.index;
    sky.doors = DOORS.index.map(n => ({ name:n, label:ROOMS[n][2], dir:[ROOMS[n][0] - c[0], ROOMS[n][1] - c[1]] }));
    sky.aim = sky.aim || { x:0, y:0, dir:null, to:null, lock:0 };
  }

  // ---- a room's sides: a strip along each (above everything, outside the page) and a hint ----
  const ARROW = { '-1,0':'←', '1,0':'→', '0,-1':'↑', '0,1':'↓', '1,1':'↘', '-1,1':'↙', '1,-1':'↗', '-1,-1':'↖' };
  const sides = {};
  Object.keys(ARROW).forEach(function(key){
    const strip = document.createElement('div');
    strip.className = 'room-strip';
    strip.setAttribute('data-dir', key);
    const hint = document.createElement('div');
    hint.className = 'room-hint';
    hint.setAttribute('data-dir', key);
    hint.setAttribute('aria-hidden', 'true');
    hint.innerHTML = '<span class="room-hint-mask"><span class="room-hint-word"></span></span>';
    html.appendChild(strip);
    html.appendChild(hint);
    sides[key] = { strip:strip, hint:hint, to:null, timer:0 };
    strip.addEventListener('pointerenter', function(){ near(key); });
    strip.addEventListener('pointerleave', function(){ away(key); });
  });
  function setSides(){
    Object.keys(sides).forEach(function(key){
      const s = sides[key], to = cur === 'index' ? null : neighbour(key);   // home has the scope
      s.to = to;
      s.strip.classList.toggle('is-live', !!to);
      if (to){
        const name = ROOMS[to][2], d = key.split(',').map(Number);
        s.hint.querySelector('.room-hint-word').textContent = d[0] < 0 ? ARROW[key] + ' ' + name : name + ' ' + ARROW[key];
      }
    });
  }
  function near(key){
    const s = sides[key];
    if (!s.to || html.classList.contains('room-lock') || html.classList.contains('whois-open')) return;
    if (s.to !== 'index') load(s.to, panels[s.to] && panels[s.to].hash);
    s.hint.classList.add('is-on');
    clearTimeout(s.timer);
    s.timer = setTimeout(function(){ s.hint.classList.remove('is-on'); go(s.to); }, DWELL_MS);
  }
  function away(key){
    const s = sides[key];
    clearTimeout(s.timer);
    s.hint.classList.remove('is-on');
  }

  // ---- placing the plane on a room: home's own layers (every child of body but the rooms) and
  // the rooms, all moved at once (the jump covers the cut) ----
  function place(name){
    cur = name;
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
    Object.keys(sides).forEach(away);
    setSides();
    try { history.replaceState(null, '', name === 'index' ? location.pathname + location.search : '#' + name); } catch(e){}
  }

  // ---- the jump ----
  const warp = document.createElement('canvas');
  warp.className = 'warp';
  warp.setAttribute('aria-hidden', 'true');
  html.appendChild(warp);
  const wctx = warp.getContext('2d');
  const JUMP_MS = 1300, PEAK = 0.7;          // the white-out's fullest, and the room changes, at 70%
  let jumping = false;
  function go(name){
    if (!ROOMS[name] || name === cur || jumping) return;
    if (name !== 'index') load(name, panels[name].hash);
    if (calm){ place(name); return; }
    const a = ROOMS[cur], b = ROOMS[name];
    jump(Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1]), function(){ place(name); });
  }
  function jump(dx, dy, atPeak){
    jumping = true;
    html.classList.add('jumping');
    const dpr = Math.min(window.devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
    warp.width = Math.round(W * dpr); warp.height = Math.round(H * dpr);
    const F = Math.max(W, H) * 0.42;         // focal length, px
    const N = Math.round(Math.min(900, W * H / 2200));
    const fresh = s => { s.x = (Math.random() * 2 - 1) * 1.4; s.y = (Math.random() * 2 - 1) * 1.4; s.z = 0.15 + Math.random() * 0.85; return s; };
    const stars = [];
    for (let i = 0; i < N; i++) stars.push(fresh({}));
    const start = performance.now();
    let changed = false, prev = start;
    const smooth = (e0, e1, t) => { const k = Math.min(1, Math.max(0, (t - e0) / (e1 - e0))); return k * k * (3 - 2 * k); };
    (function frame(now){
      const t = Math.min(1, (now - start) / JUMP_MS), dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      // flying towards that side: the point the stars stream from slides out towards it
      const toward = smooth(0, 0.6, t);
      const vx = W / 2 + dx * W * 0.34 * toward, vy = H / 2 + dy * H * 0.34 * toward;
      // speed: easing up to light speed by the white-out, then easing off as it clears
      const v = t < PEAK ? 0.12 + 3.6 * Math.pow(t / PEAK, 2.4) : 3.7 * (1 - smooth(PEAK, 1, t)) + 0.1;
      const dark = t < PEAK ? smooth(0, 0.3, t) * 0.94 : 0.94 * (1 - smooth(PEAK, 0.92, t));
      const white = t < PEAK ? smooth(0.48, PEAK, t) : 1 - smooth(PEAK, 1, t);
      wctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      wctx.clearRect(0, 0, W, H);
      wctx.fillStyle = 'rgba(4,5,11,' + dark + ')';
      wctx.fillRect(0, 0, W, H);
      wctx.lineCap = 'round';
      const seen = Math.max(dark, 0.0001) / 0.94;
      for (let i = 0; i < stars.length; i++){
        const s = stars[i];
        s.z -= v * dt;
        if (s.z <= 0.02){ fresh(s); s.z = 1; }
        const tail = s.z + Math.min(0.5, v * 0.07);
        const x1 = vx + s.x / s.z * F, y1 = vy + s.y / s.z * F;
        if (x1 < -50 || x1 > W + 50 || y1 < -50 || y1 > H + 50){ fresh(s); s.z = 1; continue; }
        const x0 = vx + s.x / tail * F, y0 = vy + s.y / tail * F;
        const near = 1 - s.z;
        wctx.strokeStyle = 'rgba(' + (200 + near * 55 | 0) + ',' + (215 + near * 40 | 0) + ',255,' + Math.min(1, near * 1.5) * seen + ')';
        wctx.lineWidth = 0.5 + near * 2.2;
        wctx.beginPath(); wctx.moveTo(x0, y0); wctx.lineTo(x1, y1); wctx.stroke();
      }
      // the light ahead, swelling into the white-out
      const g = smooth(0.25, PEAK, t) * (t < PEAK ? 1 : 1 - smooth(PEAK, 0.9, t));
      if (g > 0){
        const r = Math.max(W, H) * (0.15 + g * 0.6);
        const glow = wctx.createRadialGradient(vx, vy, 0, vx, vy, r);
        glow.addColorStop(0, 'rgba(235,242,255,' + 0.8 * g + ')');
        glow.addColorStop(1, 'rgba(235,242,255,0)');
        wctx.fillStyle = glow; wctx.fillRect(0, 0, W, H);
      }
      if (white > 0){ wctx.fillStyle = 'rgba(255,255,255,' + white + ')'; wctx.fillRect(0, 0, W, H); }
      if (!changed && t >= PEAK){ changed = true; atPeak(); }
      if (t < 1){ requestAnimationFrame(frame); return; }
      wctx.clearRect(0, 0, W, H);
      jumping = false;
      html.classList.remove('jumping');
    })(start);
  }

  // ---- the scope (home) ----
  const scope = document.createElement('div');
  scope.className = 'scope';
  scope.setAttribute('aria-hidden', 'true');
  scope.innerHTML =
    '<svg class="scope-sight" viewBox="-40 -40 80 80" width="80" height="80">' +
      '<circle class="scope-lens" r="17"/>' +
      '<path class="scope-ticks" d="M0 -31V-21M0 21V31M-31 0H-21M21 0H31"/>' +
      '<circle class="scope-lock" r="26" pathLength="1" transform="rotate(-90)"/>' +
      '<circle class="scope-dot" r="1.4"/>' +
    '</svg>' +
    '<span class="scope-read"><span class="scope-name"></span><span class="scope-xy"></span></span>';
  html.appendChild(scope);
  const lockRing = scope.querySelector('.scope-lock');
  const nameEl = scope.querySelector('.scope-name');
  const xyEl = scope.querySelector('.scope-xy');
  const pointer = { x:innerWidth / 2, y:innerHeight / 2, inside:false, link:false };
  let lockKey = null, lockFrom = 0, lockShown = 0;

  // which door the pointer's at, if any: corners first, then the sides (the top only its strip)
  function doorAt(x, y){
    const w = innerWidth, h = innerHeight;
    const cx = x < CORNER ? -1 : x > w - CORNER ? 1 : 0, cy = y < CORNER ? -1 : y > h - CORNER ? 1 : 0;
    if (cx && cy && neighbour(cx + ',' + cy)) return cx + ',' + cy;
    const ex = x < EDGE ? -1 : x > w - EDGE ? 1 : 0, ey = y < TOP ? -1 : y > h - EDGE ? 1 : 0;
    if (ex && neighbour(ex + ',0')) return ex + ',0';
    if (ey && neighbour('0,' + ey)) return '0,' + ey;
    return null;
  }
  function scoping(){
    return cur === 'index' && !jumping && !html.classList.contains('whois-open') && !html.classList.contains('room-lock');
  }
  document.addEventListener('pointermove', function(e){
    if (e.pointerType && e.pointerType !== 'mouse') return;
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.inside = true;
    pointer.link = !!(e.target.closest && e.target.closest('a[href], button, [data-pop], iframe, input'));
  }, { passive:true });
  document.addEventListener('mouseout', function(e){ if (!e.relatedTarget) pointer.inside = false; });
  window.addEventListener('blur', function(){ pointer.inside = false; });

  (function frame(now){
    requestAnimationFrame(frame);
    const on = scoping() && pointer.inside;
    html.classList.toggle('scope-on', scoping());
    scope.classList.toggle('is-on', on);
    if (!on){
      lockKey = null; lockShown = 0;
      if (sky){ sky.aim.x = 0; sky.aim.y = 0; sky.aim.lock = 0; sky.aim.to = null; }
      lockRing.style.strokeDashoffset = 1;
      return;
    }
    const w = innerWidth, h = innerHeight;
    scope.style.transform = 'translate3d(' + pointer.x + 'px,' + pointer.y + 'px,0)';
    scope.classList.toggle('is-link', pointer.link);
    const ax = Math.max(-1, Math.min(1, (pointer.x - w / 2) / (w / 2)));
    const ay = Math.max(-1, Math.min(1, (pointer.y - h / 2) / (h / 2)));
    scope.classList.toggle('flip-x', ax > 0.45);
    scope.classList.toggle('flip-y', ay > 0.45);
    xyEl.textContent = (ax < 0 ? '−' : '+') + Math.abs(ax).toFixed(2) + ' ' + (ay < 0 ? '−' : '+') + Math.abs(ay).toFixed(2);
    // locking on: only with the sky showing (not scrolled down to the quote), and not on a link
    const ink = sky && sky.view ? sky.view.ink : 1;
    const key = !pointer.link && ink > 0.5 ? doorAt(pointer.x, pointer.y) : null;
    if (key !== lockKey){
      lockKey = key; lockFrom = now;
      if (key){ const to = neighbour(key); if (to !== 'index') load(to, panels[to].hash); }
    }
    const target = lockKey ? Math.min(1, (now - lockFrom) / LOCK_MS) : 0;
    // filling at the lock's pace, falling back fast when let go
    lockShown = lockKey ? target : Math.max(0, lockShown - 0.08);
    const to = lockKey ? neighbour(lockKey) : null;
    scope.classList.toggle('is-locking', !!lockKey);
    if (lockKey) nameEl.textContent = 'LOCK ' + String(Math.round(lockShown * 100)).padStart(3, '0') + '%';
    lockRing.style.strokeDashoffset = 1 - lockShown;
    if (sky){
      sky.aim.x = ax; sky.aim.y = ay;
      sky.aim.to = to || (lockShown > 0 ? sky.aim.to : null);
      sky.aim.lock = lockShown;
    }
    if (lockKey && target >= 1){ lockKey = null; lockShown = 0; go(to); }
  })(performance.now());

  // where it opens: the room in the address, straight there
  place(ROOMS[location.hash.slice(1)] ? location.hash.slice(1) : 'index');

  // links to the rooms (JOURNEY, the pop-ups' VIEW ALL and projects) jump there instead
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
    setTimeout(function(){ go(room); }, open ? 450 : 0);
  }, true);

  // from the rooms: [CLOSE] (go home), and a project or a pop-up open in one (hold the sides)
  window.addEventListener('message', function(e){
    if (e.origin !== location.origin || !e.data || typeof e.data !== 'object') return;
    if (e.data.room === 'go' && ROOMS[e.data.to]) go(e.data.to);
    if (e.data.room === 'lock') html.classList.toggle('room-lock', !!e.data.on);
  });
})();

/* A room of the plane (an inner page in home's frame, page.html?room; "Space"): its [CLOSE]
   pans home rather than leaving, and while a project or pop-up is open in it, home's sides are
   held, so they don't pan away from under it. */
(function(){
  const html = document.documentElement;
  if (window.parent === window || !/[?&]room\b/.test(location.search)) return;
  html.classList.add('room-embed');
  const tell = msg => window.parent.postMessage(msg, location.origin);
  document.addEventListener('click', function(e){
    const close = e.target.closest && e.target.closest('.close-btn');
    if (!close) return;
    e.preventDefault(); e.stopImmediatePropagation();
    tell({ room:'go', to:'index' });
  }, true);
  let locked = false;
  new MutationObserver(function(){
    const now = /\b(view-open|view-going|whois-open)\b/.test(html.className);
    if (now !== locked){ locked = now; tell({ room:'lock', on:now }); }
  }).observe(html, { attributes:true, attributeFilter:['class'] });
})();

