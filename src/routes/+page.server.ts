import { db } from '$lib/server/db';
import { ship } from '$lib/server/db/schema';
import { desc } from 'drizzle-orm';
import { renderContent } from '$lib/server/markdown';
import { env } from '$env/dynamic/private';
import { parseAttachments } from '$lib/server/attachments';

if (!env.ISR_BYPASS_TOKEN) throw new Error('ISR_BYPASS_TOKEN is not set');

export const config = {
	isr: {
		expiration: 60,
		bypassToken: env.ISR_BYPASS_TOKEN
	}
};

export async function load() {
	const ships = await db.select().from(ship).orderBy(desc(ship.shippedAt));

	// Query order puts the most recent public display name first. Resolve
	// mentions from this feed before making a separate Discord request.
	const knownUsers = new Map<string, string>();
	for (const { userId, username } of ships) {
		if (!knownUsers.has(userId)) knownUsers.set(userId, username);
	}

	const mapped = await Promise.all(
		ships.map(async (s) => {
			const stored = parseAttachments(s.attachments);
			const contentHtml = s.content?.trim() ? await renderContent(s.content, knownUsers) : null;
			return {
				id: s.id,
				username: s.username,
				avatarUrl: s.avatarUrl,
				shippedAt: s.shippedAt,
				contentHtml,
				attachments: stored.map((a) => ({
					url: a.url,
					type: a.type,
					filename: a.filename,
					width: a.width,
					height: a.height
				}))
			};
		})
	);

	return {
		ships: mapped.filter((s) => {
			const hasContent = !!s.contentHtml;
			const hasMedia = s.attachments.some(
				(a) => a.type.startsWith('image') || a.type.startsWith('video')
			);
			return hasContent || hasMedia;
		})
	};
}
