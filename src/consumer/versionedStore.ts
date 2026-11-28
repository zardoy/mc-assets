/** parsed version strings ('latest' and the game versions: a few dozen entries) */
const semverNumbers = new Map<string, number>()

export class VersionedStore<T = string> {
    data: {
        latest: Record<string, T>
        [version: string]: Record<string, T>
    } = {
            latest: {}
        }

    previousVersion = ''
    currentVersion = ''
    inclusive = true

    constructor(public strictVersioned = false) {
        if (strictVersioned) {
            this.data = {} as any
        }
    }

    /** sorted versions of the current `data` object, recomputed when a version is added or `data` is replaced */
    private sortedCache?: { data: object, count: number, versions: string[] }

    get versionsSorted() {
        return [...this.getSortedVersions()]
    }

    /** `get` runs this for every lookup (thousands of times when item icons are generated): sorting each time showed up in phone profiles */
    private getSortedVersions() {
        const keys = Object.keys(this.data)
        const cache = this.sortedCache
        if (cache && cache.data === this.data && cache.count === keys.length) return cache.versions
        const versions = keys.filter(x => x !== 'latest').sort((a, b) => this.semverToNumber(a) - this.semverToNumber(b))
        if (!this.strictVersioned) versions.push('latest')
        this.sortedCache = { data: this.data, count: keys.length, versions }
        return versions
    }

    /** The order is important: from newest to oldest */
    push(version: string, key: string, data: T) {
        this.currentVersion ||= version
        if (this.currentVersion !== version) {
            if (this.strictVersioned) {
                this.previousVersion = this.currentVersion
            } else {
                this.previousVersion = this.previousVersion ? this.currentVersion : 'latest'
            }
            this.currentVersion = version
        }
        if (this.data[this.previousVersion]?.[key] === data) return

        if (this.strictVersioned) {
            this.data[version] ??= {}
            this.data[version]![key] = data
        } else {
            if (this.data.latest[key]) {
                this.data[version] ??= {}
                this.data[version]![key] = data
            } else {
                this.data.latest[key] = data
            }
        }
    }

    get(version: string, key: string, inclusive = this.inclusive): T | undefined {
        const verNum = this.semverToNumber(version)
        let firstNextVersion
        for (const ver of this.getSortedVersions()) {
            if ((inclusive ? verNum <= this.semverToNumber(ver) : verNum < this.semverToNumber(ver)) && this.data[ver]?.[key]) {
                firstNextVersion = ver
                break
            }
        }
        let result
        if (this.strictVersioned) {
            result = this.data[firstNextVersion]?.[key]
        } else {
            if (this.data[firstNextVersion]?.[key]) result = this.data[firstNextVersion]![key]
            else if (this.data.latest[key]) result = this.data.latest[key]
        }
        return result && typeof result === 'object' ? structuredClone(result) : result
    }

    semverToNumber(version: string) {
        let num = semverNumbers.get(version)
        if (num === undefined) {
            const [x, y = '0', z = '0'] = version.split('.')
            num = +`${x!.padStart(2, '0')}${y.padStart(2, '0')}${z.padStart(2, '0')}`
            semverNumbers.set(version, num)
        }
        return num
    }

    loadData(data: typeof this.data) {
        this.data = data
    }
}
