<script lang="ts">
	import ship1 from '../assets/ship1.png';
	import ship2 from '../assets/ship2.png';
	import { initGliderSmoke } from '$lib/gliderSmoke';

	let { data } = $props();

	const frames = [ship1, ship2];
	let frame = $state(0);

	$effect(() => {
		const interval = setInterval(() => {
			frame = frame === 0 ? 1 : 0;
		}, 500);
		return () => {
			clearInterval(interval);
		};
	});

	let smokeCanvas: HTMLCanvasElement;
	let shipRef = $state<HTMLDivElement>();

	// Position canvas over the ship sprite
	$effect(() => {
		if (!smokeCanvas || !shipRef) return;
		function positionCanvas() {
			if (!shipRef || !smokeCanvas) return;
			const rect = shipRef.getBoundingClientRect();
			const scrollY = window.scrollY;
			// Canvas is 60*4=240px wide, 80*4=320px tall, anchored bottom-left of ship
			smokeCanvas.style.left = `${rect.left}px`;
			smokeCanvas.style.top = `${rect.top + scrollY + rect.height - 320 - 32}px`;
		}
		positionCanvas();
		window.addEventListener('scroll', positionCanvas, { passive: true });
		window.addEventListener('resize', positionCanvas);
		return () => {
			window.removeEventListener('scroll', positionCanvas);
			window.removeEventListener('resize', positionCanvas);
		};
	});

	$effect(() => {
		if (!smokeCanvas) return;
		const cleanup = initGliderSmoke(smokeCanvas, {
			gridCols: 60,
			gridRows: 80,
			cellSize: 4,
			speedMs: 120,
			cellColor: [1, 1, 1],
			spawnCol: 8,
			spawnRow: 68,
			spawnInterval: 30
		});
		return cleanup;
	});

	function relativeTime(iso: string): string {
		const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto', style: 'narrow' });
		const diff = Date.now() - new Date(iso).getTime();
		const minutes = Math.floor(diff / 60000);
		if (minutes < 1) return 'just now';
		else if (minutes < 60) return formatter.format(-minutes, 'minute');
		const hours = Math.floor(minutes / 60);
		if (hours < 24) return formatter.format(-hours, 'hour');
		const days = Math.floor(hours / 24);
		if (days < 14) return formatter.format(-days, 'day');
		const weeks = Math.floor(days / 7);
		return formatter.format(-weeks, 'week');
	}

	let masonryContainer = $state<HTMLDivElement>();
	let masonryReady = $state(false);
	let savedScrollY: number | null = null;

	function layoutMasonry() {
		if (!masonryContainer) return;
		const items = Array.from(masonryContainer.children) as HTMLElement[];
		if (items.length === 0) return;

		const containerWidth = masonryContainer.offsetWidth;
		const cols =
			containerWidth >= 1280 ? 4 : containerWidth >= 1024 ? 3 : containerWidth >= 640 ? 2 : 1;
		const colWidth = containerWidth / cols;
		const colHeights = new Array(cols).fill(0);

		for (const item of items) {
			item.style.position = 'absolute';
			item.style.width = `${colWidth}px`;
		}

		// Batch layout reads, then write positions once. Reading offsetHeight
		// between individual style changes forced a reflow for every ship.
		const heights = items.map((item) => item.offsetHeight);
		for (const [i, item] of items.entries()) {
			const shortest = colHeights.indexOf(Math.min(...colHeights));
			item.style.left = `${shortest * colWidth}px`;
			item.style.top = `${colHeights[shortest]}px`;
			colHeights[shortest] += heights[i];
		}

		masonryContainer.style.height = `${Math.max(...colHeights)}px`;
		if (!masonryReady) masonryReady = true;

		// Lazy images below the fold might never load. Restore scroll once.
		if (
			savedScrollY !== null &&
			savedScrollY <= document.documentElement.scrollHeight - window.innerHeight
		) {
			window.scrollTo(0, savedScrollY);
			savedScrollY = null;
		}
	}

	$effect(() => {
		// Read saved scroll on mount
		const saved = sessionStorage.getItem('ships-scroll');
		if (saved && !location.hash) savedScrollY = parseInt(saved);

		// Save scroll position on unload
		const onBeforeUnload = () => {
			sessionStorage.setItem('ships-scroll', String(window.scrollY));
		};
		window.addEventListener('beforeunload', onBeforeUnload);
		return () => window.removeEventListener('beforeunload', onBeforeUnload);
	});

	$effect(() => {
		if (!masonryContainer) return;

		layoutMasonry();

		const container = masonryContainer;
		// Grid positions can change during hydration. Resolve the original
		// fragment against the enhanced layout instead of an old scroll offset.
		const target = location.hash && document.getElementById(location.hash.slice(1));
		if (target && container.contains(target)) target.scrollIntoView();
		let frame = 0;
		const schedule = () => {
			if (frame) return;
			frame = requestAnimationFrame(() => {
				frame = 0;
				layoutMasonry();
			});
		};
		const ro = new ResizeObserver(schedule);
		ro.observe(container);
		container.addEventListener('load', schedule, true);

		return () => {
			cancelAnimationFrame(frame);
			ro.disconnect();
			container.removeEventListener('load', schedule, true);
		};
	});
</script>

<main class="min-h-screen overflow-x-clip bg-bg">
	<canvas
		bind:this={smokeCanvas}
		class="pointer-events-none absolute z-20"
		style="image-rendering: pixelated;"
	></canvas>
	<header class="relative border-b-4 border-border bg-bg px-6 py-8 md:px-12 lg:px-24">
		<div
			class="flex flex-col-reverse items-start gap-4 sm:flex-row sm:items-end sm:justify-between"
		>
			<div>
				<h1 class="font-pixel text-5xl leading-tight text-text md:text-7xl">
					Purdue Hackers Ships
				</h1>
				<p class="mt-1 max-w-2xl font-body text-sm text-muted">
					See what Purdue students are building, from the first prototype to a finished project.
					These are updates shared by members of Purdue Hackers.
				</p>
				<nav
					aria-label="Explore Purdue Hackers"
					class="mt-4 flex flex-wrap gap-x-5 gap-y-2 font-body text-sm text-text"
				>
					<a class="underline" href="https://events.purduehackers.com/hack-night"
						>Meet builders at Hack Night</a
					>
					<a class="underline" href="https://makerspace.purduehackers.com/">The Makerspace</a>
					<a class="underline" href="https://grants.purduehackers.com/">Project funding</a>
					<a class="underline" href="https://spill.purduehackers.com/">spill ≋ exhibition</a>
					<a class="underline" href="https://bento.purduehackers.com/">BENTO 🍱 talks</a>
				</nav>
			</div>
			<div class="relative shrink-0" bind:this={shipRef}>
				<img
					src={frames[frame]}
					alt="Ship"
					class="relative h-[80px] w-[80px]"
					style="image-rendering: pixelated; filter: invert(1);"
				/>
			</div>
		</div>
	</header>

	{#if data.ships.length === 0}
		<div class="flex items-center justify-center py-24">
			<p class="font-body text-lg text-muted">No ships yet.</p>
		</div>
	{:else}
		<div class="masonry" bind:this={masonryContainer} class:masonry-ready={masonryReady}>
			{#each data.ships as ship, index (ship.id)}
				<article id={`ship-${ship.id}`} class="scroll-mt-10 border-4 border-border p-4 font-body">
					<div class="flex flex-wrap items-center gap-2">
						{#if ship.avatarUrl}
							<img
								src={ship.avatarUrl}
								alt=""
								loading="lazy"
								width="24"
								height="24"
								class="h-6 w-6 rounded-full"
							/>
						{:else}
							<div class="h-6 w-6 rounded-full bg-border"></div>
						{/if}
						<h2 class="text-sm font-bold text-text">{ship.username}</h2>
						<a
							href={`#ship-${ship.id}`}
							class="ml-auto text-sm text-muted underline"
							aria-label={`Link to ${ship.username}’s ship`}
						>
							<time
								datetime={ship.shippedAt}
								title={new Date(ship.shippedAt).toLocaleString('en-US', { timeZone: 'UTC' }) +
									' UTC'}>{relativeTime(ship.shippedAt)}</time
							>
						</a>
					</div>

					{#if ship.contentHtml}
						<div
							class="ship-content mt-2 text-sm break-words text-muted"
							style="overflow-wrap: anywhere;"
						>
							{@html ship.contentHtml}
						</div>
					{/if}

					{#if ship.attachments && ship.attachments.length > 0}
						<div class="mt-3 flex flex-col items-start gap-2">
							{#each ship.attachments as attachment, i (attachment.url + '-' + i)}
								{#if attachment.type.startsWith('image')}
									<img
										src={attachment.url}
										alt={attachment.filename}
										loading={index < 4 ? 'eager' : 'lazy'}
										decoding="async"
										width={attachment.width}
										height={attachment.height}
										class="max-w-full rounded"
										style={attachment.width && attachment.height
											? `aspect-ratio: ${attachment.width}/${attachment.height};`
											: ''}
									/>
								{:else if attachment.type.startsWith('video')}
									<video
										src={attachment.url}
										controls
										preload={index < 4 ? 'metadata' : 'none'}
										width={attachment.width}
										height={attachment.height}
										class="max-w-full rounded"
										style={attachment.width && attachment.height
											? `aspect-ratio: ${attachment.width}/${attachment.height};`
											: 'aspect-ratio: 16/9;'}
										onloadedmetadata={() => layoutMasonry()}
									>
										<track kind="captions" />
									</video>
								{/if}
							{/each}
						</div>
					{/if}
				</article>
			{/each}
		</div>
		{#if masonryReady}
			<div class="py-12 text-center font-body text-sm text-muted">
				You've reached the end! That's every ship so far.
			</div>
		{/if}
	{/if}
</main>

<style>
	/* Readable immediately, including without JavaScript. JS enhances the grid
	   with masonry positioning once mounted. */
	.masonry {
		position: relative;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
	}

	.masonry-ready {
		display: block;
	}
</style>
