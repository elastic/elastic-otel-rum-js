/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

const GALLERY_IMAGES = [
    {
        src: 'https://farm3.staticflickr.com/2875/9069037713_1752f5daeb.jpg',
        alt: 'Peyto Lake',
    },
    {
        src: 'https://farm3.staticflickr.com/2813/9069585985_80da8db54f.jpg',
        alt: 'Train',
    },
    {
        src: 'https://farm6.staticflickr.com/5456/9121446012_c1640e42d0.jpg',
        alt: 'T-Shirt Store',
    },
    {
        src: 'https://farm8.staticflickr.com/7357/9086701425_fda3024927.jpg',
        alt: 'Mountain',
    },
    {
        src: './images/gallery-image-christmas.jpg',
        alt: 'Christmas ornaments',
    },
];

const VISIBLE_IMAGES = 4;
const SLIDE_MS = 400;

/** Data is authored in metres; the selected unit scales it. */
const UNITS = {
    m: {label: 'Metres', factor: 1, suffix: 'm'},
    ft: {label: 'Feet', factor: 3.28084, suffix: 'ft'},
    in: {label: 'Inches', factor: 39.3701, suffix: 'in'},
};
const DEFAULT_GRAPH_HEADING = 'Trail elevation graphs';
const BAR_DATA = [
    ['Mon', 120],
    ['Tue', 340],
    ['Wed', 210],
    ['Thu', 480],
    ['Fri', 390],
];
const LINE_DATA = [20, 90, 60, 180, 150, 260, 220, 340];

const template = `
    <style>
        .home-cover {
            height: 260px;
            margin: 0 0 1.5em;
            border-radius: 6px;
            background-image: url('./images/meadow-cover-image.jpg');
            background-size: cover;
            background-position: center;
        }
        .home-gallery-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-top: 1.5em;
        }
        .home-gallery-header h3 { margin: 0; }
        .home-gallery-arrows button { margin-left: 0.5em; }
        .home-gallery-viewport { overflow: hidden; margin-top: 0.75em; }
        .home-gallery-track {
            display: flex;
            gap: 16px;
            transition: transform ${SLIDE_MS}ms ease-in-out;
        }
        .home-gallery-track.no-transition { transition: none; }
        .home-gallery-item {
            flex: 0 0 calc((100% - ${(VISIBLE_IMAGES - 1) * 16}px) / ${VISIBLE_IMAGES});
        }
        .home-gallery-item img { display: block; width: 100%; height: auto; }
        .home-graphs-form {
            display: flex;
            gap: 16px;
            margin-top: 2em;
        }
        .home-graphs-form label { flex: 1; display: flex; flex-direction: column; font-size: 0.85em; }
        .home-graphs-form input,
        .home-graphs-form select { width: 100%; box-sizing: border-box; }
        .home-graphs { display: flex; gap: 16px; margin-top: 1em; }
        .home-graphs canvas { flex: 1 1 0; min-width: 0; height: auto; border: 1px solid #eee; }
    </style>

    <div class="home-cover" role="img" aria-label="Meadow cover"></div>

    <h2 class="content-subhead">Home Component</h2>
    <p>
        This is the Home component. It just loads some static assets that should appear as resource timing
        log events. Also the navigation timing data should be send as a log. Also the static assets lie the
        main CSS files and the JS ones should be present as well.
    </p>

    <div class="home-gallery-header">
        <h3>Gallery</h3>
        <div class="home-gallery-arrows">
            <button type="button" class="pure-button" id="home-gallery-prev" aria-label="Previous image">&larr;</button>
            <button type="button" class="pure-button" id="home-gallery-next" aria-label="Next image">&rarr;</button>
        </div>
    </div>
    <div class="home-gallery-viewport">
        <div class="home-gallery-track" id="home-gallery-track"></div>
    </div>

    <form class="home-graphs-form" id="home-graphs-form" autocomplete="off">
        <label>
            Graphs heading
            <input type="text" id="home-graphs-heading" placeholder="${DEFAULT_GRAPH_HEADING}">
        </label>
        <label>
            Unit
            <select id="home-graphs-unit">
                ${Object.entries(UNITS)
                    .map(
                        ([value, {label}]) =>
                            `<option value="${value}">${label}</option>`
                    )
                    .join('')}
            </select>
        </label>
    </form>
    <h3 id="home-graphs-title">${DEFAULT_GRAPH_HEADING}</h3>
    <div class="home-graphs">
        <canvas id="home-graph-bars" width="360" height="240"></canvas>
        <canvas id="home-graph-line" width="360" height="240"></canvas>
    </div>
`;

/**
 * @param {number} value
 * @returns {number}
 */
function niceStep(value) {
    const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
    const normalized = value / magnitude;
    const nice =
        normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
    return nice * magnitude;
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{label: string, values: number[]}} series
 * @param {string} unitSuffix
 * @param {'bars' | 'line'} kind
 */
function drawGraph(canvas, {label, values}, unitSuffix, kind) {
    const ctx = canvas.getContext('2d');
    const {width, height} = canvas;
    const pad = {left: 56, right: 12, top: 28, bottom: 28};
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;
    const step = niceStep(Math.max(...values) / 4);
    const yMax = Math.ceil(Math.max(...values) / step) * step;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#333';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`${label} (${unitSuffix})`, pad.left, 16);

    ctx.font = '11px sans-serif';
    ctx.strokeStyle = '#ddd';
    ctx.fillStyle = '#777';
    for (let tick = 0; tick <= yMax + 1e-9; tick += step) {
        const y = pad.top + plotH - (tick / yMax) * plotH;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(width - pad.right, y);
        ctx.stroke();
        ctx.fillText(`${Math.round(tick)} ${unitSuffix}`, 4, y + 4);
    }

    const slot = plotW / values.length;
    if (kind === 'bars') {
        values.forEach((value, i) => {
            const barH = (value / yMax) * plotH;
            ctx.fillStyle = '#3b82c4';
            ctx.fillRect(
                pad.left + i * slot + slot * 0.15,
                pad.top + plotH - barH,
                slot * 0.7,
                barH
            );
            ctx.fillStyle = '#777';
            ctx.fillText(
                BAR_DATA[i][0],
                pad.left + i * slot + slot * 0.25,
                height - 10
            );
        });
    } else {
        ctx.strokeStyle = '#e0653a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        values.forEach((value, i) => {
            const x = pad.left + (i + 0.5) * slot;
            const y = pad.top + plotH - (value / yMax) * plotH;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        });
        ctx.stroke();
        ctx.lineWidth = 1;
        ctx.fillStyle = '#777';
        values.forEach((_, i) =>
            ctx.fillText(`km ${i + 1}`, pad.left + i * slot + 2, height - 10)
        );
    }
}

/**
 * Renders a window of VISIBLE_IMAGES images over the list. Rolling slides the
 * track by one image with a CSS transition; the image leaving the window is
 * removed from the DOM once the transition ends.
 *
 * @param {HTMLElement} target
 */
function setupGallery(target) {
    const track = target.querySelector('#home-gallery-track');
    let start = 0;
    let rolling = false;

    const imageAt = (offset) =>
        GALLERY_IMAGES[
            (start + offset + GALLERY_IMAGES.length * 2) % GALLERY_IMAGES.length
        ];

    const createItem = ({src, alt}) => {
        const item = document.createElement('div');
        item.className = 'home-gallery-item';
        const img = document.createElement('img');
        img.src = src;
        img.alt = alt;
        item.appendChild(img);
        return item;
    };

    const render = () => {
        track.replaceChildren(
            ...Array.from({length: VISIBLE_IMAGES}, (_, i) =>
                createItem(imageAt(i))
            )
        );
    };

    const slideWidth = () =>
        track.firstElementChild.getBoundingClientRect().width + 16;

    /** @param {1 | -1} direction 1 = next (images move left), -1 = previous */
    const roll = (direction) => {
        if (rolling) return;
        rolling = true;
        const distance = slideWidth();

        if (direction === 1) {
            track.appendChild(createItem(imageAt(VISIBLE_IMAGES)));
            track.style.transform = `translateX(-${distance}px)`;
        } else {
            track.classList.add('no-transition');
            track.insertBefore(createItem(imageAt(-1)), track.firstChild);
            track.style.transform = `translateX(-${distance}px)`;
            // Commit the starting offset before enabling the transition.
            track.getBoundingClientRect();
            track.classList.remove('no-transition');
            track.style.transform = 'translateX(0)';
        }

        // `transitionend` does not fire when transitions are disabled or the
        // tab is in the background, so a timeout guarantees the roll completes.
        let fallbackTimer;
        const finish = () => {
            track.removeEventListener('transitionend', onTransitionEnd);
            clearTimeout(fallbackTimer);
            start =
                (start + direction + GALLERY_IMAGES.length) %
                GALLERY_IMAGES.length;
            const leaving =
                direction === 1
                    ? track.firstElementChild
                    : track.lastElementChild;
            leaving.remove();
            track.classList.add('no-transition');
            track.style.transform = '';
            track.getBoundingClientRect();
            track.classList.remove('no-transition');
            rolling = false;
        };
        const onTransitionEnd = (e) => {
            if (e.target === track && e.propertyName === 'transform') {
                finish();
            }
        };
        track.addEventListener('transitionend', onTransitionEnd);
        fallbackTimer = setTimeout(finish, SLIDE_MS + 200);
    };

    render();
    target
        .querySelector('#home-gallery-next')
        .addEventListener('click', () => roll(1));
    target
        .querySelector('#home-gallery-prev')
        .addEventListener('click', () => roll(-1));
}

/**
 * @param {HTMLElement} target
 */
function setupGraphs(target) {
    const headingInput = target.querySelector('#home-graphs-heading');
    const unitSelect = target.querySelector('#home-graphs-unit');
    const title = target.querySelector('#home-graphs-title');
    const bars = target.querySelector('#home-graph-bars');
    const line = target.querySelector('#home-graph-line');

    const redraw = () => {
        const {factor, suffix} = UNITS[unitSelect.value];
        drawGraph(
            bars,
            {
                label: 'Daily climb',
                values: BAR_DATA.map(([, metres]) => metres * factor),
            },
            suffix,
            'bars'
        );
        drawGraph(
            line,
            {
                label: 'Elevation profile',
                values: LINE_DATA.map((metres) => metres * factor),
            },
            suffix,
            'line'
        );
    };

    // A single text input makes Enter trigger implicit form submission.
    target
        .querySelector('#home-graphs-form')
        .addEventListener('submit', (e) => e.preventDefault());
    headingInput.addEventListener('input', () => {
        title.textContent = headingInput.value.trim() || DEFAULT_GRAPH_HEADING;
    });
    unitSelect.addEventListener('change', redraw);
    redraw();
}

/**
 * @param {HTMLElement} target
 */
export function Component(target) {
    target.innerHTML = template;
    setupGallery(target);
    setupGraphs(target);
}
