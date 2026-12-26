<script lang="ts">
	import IconClose from './icons/icon-close.svelte';
	import IconShare from './icons/icon-share.svelte';
	import IconWhatsapp from './icons/icon-whatsapp.svelte';
	import { currentList, currentUid, user } from '$lib/store';

	let dialog: HTMLDialogElement;
	let qrCodeElement: HTMLElement;
	let shareUrl = $state('');
	const sharingExtra = $derived(!!$currentUid?.startsWith(`${$user?.uid}/lists/`));
	const shareName = $derived(sharingExtra ? ($currentList?.name ?? 'this list') : 'My list');

	const whatsappUrl = $derived(
		`https://wa.me/?text=${encodeURIComponent(`Here is the link to access my list: ${shareUrl}`)}`
	);

	async function shareQrCode() {
		const target = sharingExtra ? $currentUid : $user?.uid;
		shareUrl = `${window.location.origin}?friend=${encodeURIComponent(target ?? '')};${encodeURIComponent(
			$user?.email as string
		)}`;
		dialog.showModal();

		const { default: QRCodeStyling } = await import('qr-code-styling');
		const qrCode = new QRCodeStyling({
			width: 220,
			height: 220,
			type: 'svg',
			data: shareUrl,
			image: `/my-market-list-logo.svg`,
			dotsOptions: { type: 'rounded', color: '#10204a' },
			backgroundOptions: { color: '#ffffff' },
			imageOptions: { crossOrigin: 'anonymous', margin: 2, imageSize: 0.3 }
		});
		qrCodeElement.innerHTML = '';
		qrCode.append(qrCodeElement);
	}
</script>

<button type="button" class="btn ml-auto flex-none" onclick={shareQrCode}>
	<IconShare classes="h-4 w-4" />
	Share
</button>

<!-- A click on the dialog itself, not on the label inside it, is a click on the backdrop -->
<dialog
	bind:this={dialog}
	aria-labelledby="share-title"
	onclick={(event) => event.target === dialog && dialog.close()}
>
	<div class="label-scallop grid justify-items-center gap-4 text-center">
		<div>
			<h2 id="share-title" class="text-3xl font-black leading-tight">Share {shareName}</h2>
			<p class="mt-1 text-balance">Let someone scan this, or send them the link.</p>
		</div>
		<div bind:this={qrCodeElement} class="h-[220px] w-[220px]"></div>
		<a href={whatsappUrl} target="_blank" rel="noopener noreferrer" class="btn">
			<IconWhatsapp classes="h-5 w-5" />
			Send on WhatsApp
		</a>
		<button type="button" onclick={() => dialog.close()} class="btn btn-quiet">
			<IconClose classes="h-4 w-4" />
			Close
		</button>
	</div>
</dialog>

<style>
	dialog {
		width: min(22rem, calc(100vw - 2rem));
		margin: auto;
		background: none;
		color: var(--ink);
		overflow: visible;
	}
	dialog::backdrop {
		background: rgb(16 32 74 / 0.55);
	}
	dialog[open] > div {
		animation: slap 0.28s cubic-bezier(0.3, 0, 0.6, 1.3);
	}
	@keyframes slap {
		from {
			opacity: 0;
			transform: scale(1.4) rotate(6deg);
		}
	}
</style>
