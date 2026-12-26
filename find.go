package main

import (
	"bufio"
	"net"
	"net/netip"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Sucht ftpd im Heimnetz: Jede Adresse der eigenen Netze bekommt kurz Besuch auf Port 5000.
// Als Treffer zählt nur, wer sich dort als FTP-Server meldet.

var ownNets = func() []netip.Addr {
	var out []netip.Addr
	l, _ := net.Interfaces()
	for _, i := range l {
		if i.Flags&net.FlagUp == 0 || i.Flags&net.FlagLoopback != 0 {
			continue
		}
		as, _ := i.Addrs()
		for _, a := range as {
			if p, err := netip.ParsePrefix(a.String()); err == nil && p.Addr().Is4() && p.Addr().IsPrivate() {
				out = append(out, p.Addr())
			}
		}
	}
	return out
}

func ftpGreets(addr string, wait time.Duration) bool {
	c, err := net.DialTimeout("tcp", addr, wait)
	if err != nil {
		return false
	}
	defer c.Close()
	c.SetDeadline(time.Now().Add(3 * time.Second))
	l, _ := bufio.NewReaderSize(c, 512).ReadSlice('\n')
	if !strings.HasPrefix(string(l), "220") {
		return false
	}
	c.Write([]byte("QUIT\r\n"))
	return true
}

// ftpFind liefert die gefundenen Adressen. Antwortet die zuletzt benutzte, genügt sie.
func ftpFind(last string) []string {
	out := []string{}
	if a, err := ftpAddr(last); err == nil && ftpGreets(a, 1500*time.Millisecond) {
		return append(out, strings.TrimSuffix(a, ":"+strconv.Itoa(ftpPort)))
	}
	seen := map[netip.Addr]bool{}
	var todo []netip.Addr
	for _, own := range ownNets() { // auch in großen Netzen nur die eigenen 256 Adressen
		b := own.As4()
		for i := 1; i < 255; i++ {
			b[3] = byte(i)
			if a := netip.AddrFrom4(b); a != own && !seen[a] {
				seen[a], todo = true, append(todo, a)
			}
		}
	}
	var mu sync.Mutex
	var wg sync.WaitGroup
	slots := make(chan struct{}, 128)
	for _, a := range todo {
		slots <- struct{}{}
		wg.Add(1)
		go func() {
			defer func() { <-slots; wg.Done() }()
			if ftpGreets(net.JoinHostPort(a.String(), strconv.Itoa(ftpPort)), 1500*time.Millisecond) {
				mu.Lock()
				out = append(out, a.String())
				mu.Unlock()
			}
		}()
	}
	wg.Wait()
	return out
}
