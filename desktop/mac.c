#include <mach-o/dyld.h>
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
#include <libgen.h>

int main(void) {
    char executable[PATH_MAX], resolved[PATH_MAX], python[PATH_MAX];
    uint32_t length = sizeof executable;
    if (_NSGetExecutablePath(executable, &length) || !realpath(executable, resolved)) return 1;
    int n = snprintf(python, sizeof python, "%s/../Resources/runtime/bin/python3.12", dirname(resolved));
    if (n <= 0 || n >= (int)sizeof python) return 1;
    execl(python, python, "-I", "-B", "-X", "utf8", "-m", "verwrity.desktop", (char *)NULL);
    perror("Verwrity");
    return 1;
}
