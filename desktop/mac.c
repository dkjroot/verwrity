#include <mach-o/dyld.h>
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <libgen.h>

int main(void) {
    char executable[PATH_MAX], resolved[PATH_MAX], script[PATH_MAX];
    uint32_t length = sizeof executable;
    if (_NSGetExecutablePath(executable, &length) || !realpath(executable, resolved)) return 1;
    int n = snprintf(script, sizeof script, "%s/../Resources/Verwrity", dirname(resolved));
    if (n <= 0 || n >= (int)sizeof script) return 1;
    execl("/bin/sh", "sh", script, (char *)NULL);
    perror("Verwrity");
    return 1;
}
