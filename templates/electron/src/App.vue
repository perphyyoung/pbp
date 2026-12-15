<script setup lang="ts">
import { onMounted, ref } from "vue";

const pong = ref("");

onMounted(async () => {
  pong.value = await window.api.ping();
  void window.api.log("info", "[ui] 应用已启动");
});
</script>

<template>
  <main class="flex h-full flex-col items-center justify-center gap-3 text-slate-200">
    <h1 class="text-lg font-semibold">{{AppTitle}}</h1>
    <p class="text-sm text-slate-400">{{ pong }}</p>
  </main>
</template>
