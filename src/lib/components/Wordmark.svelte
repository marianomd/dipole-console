<script lang="ts">
  let { size = 30 }: { size?: number } = $props();
</script>
<div class="wm">
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"><path d="M5 14h20m14 0h20M32 30v28M25 14l7 16 7-16"/><circle cx="32" cy="30" r="3"/></g></svg>
  <div><div class="name" style:font-size={`${size * 0.8}px`}>Dipole</div><div class="sub">Console</div></div>
</div>
<style>.wm{display:flex;align-items:center;gap:10px}.name{font-family:"Barlow Semi Condensed",sans-serif;font-weight:600;line-height:1}.sub{color:var(--sub);font-size:11px;letter-spacing:.18em;text-transform:uppercase}</style>
